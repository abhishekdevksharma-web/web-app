import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import {
  AppIcon,
  TabHeader,
  Button,
  Card,
  Eyebrow,
  NumericText,
  Page,
  SectionTitle,
  SkeletonBlock,
  StatusPill,
} from '../../components/ui';
import { useDashboardRefreshOnFocus } from '../../hooks/use-dashboard-refresh-on-focus';
import { formatRupees, formatShortDate } from '../../lib/format';
import { useApp } from '../../state/app-state';
import { UpdateTopButton } from '../../components/update-manager';

export default function WalletScreen() {
  const mutedColor = useCSSVariable('--color-app-muted');
  const placeholderColor = typeof mutedColor === 'string' ? mutedColor : '#94a3b8';
  const {
    balance,
    transactions,
    withdrawals,
    loading,
    refreshing,
    requestWithdrawal,
    dataError,
    reload,
  } = useApp();
  useDashboardRefreshOnFocus();
  const [amount, setAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);
  const [visibleTransactionCount, setVisibleTransactionCount] = useState(20);
  const pendingTotal = withdrawals
    .filter((request) => request.status === 'Pending')
    .reduce((sum, request) => sum + request.amount, 0);
  const pendingCount = withdrawals.filter((request) => request.status === 'Pending').length;
  const visibleTransactions = transactions.slice(0, visibleTransactionCount);

  const submitWithdrawal = async () => {
    setSubmittingWithdrawal(true);
    try {
      const result = await requestWithdrawal(Number(amount), upiId);
      if (result === 'invalid') {
        setMessage('Enter a valid whole-rupee amount and UPI ID.');
        setMessageIsError(true);
        return;
      }
      if (result === 'insufficient-balance') {
        setMessage('That amount is above your available balance.');
        setMessageIsError(true);
        return;
      }
      setMessage('Request saved for manual review. No payout transfer is initiated.');
      setMessageIsError(false);
      setAmount('');
      setShowForm(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The request could not be saved.');
      setMessageIsError(true);
    } finally {
      setSubmittingWithdrawal(false);
    }
  };

  return (
    <Page onRefresh={() => reload().catch(() => undefined)} refreshing={refreshing}>
      <TabHeader title="Wallet" icon="wallet-outline" rightAction={<UpdateTopButton />} />
      {dataError ? (
        <Card className="mb-4 p-4">
          <Text className="text-sm font-bold text-app-red">Wallet data could not be loaded</Text>
          <Text className="mt-1 text-xs leading-5 text-app-muted">{dataError}</Text>
        </Card>
      ) : null}

      <Card className="mb-4 p-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1">
            <Eyebrow>AVAILABLE BALANCE</Eyebrow>
            {loading ? (
              <SkeletonBlock className="mt-3 h-10 w-40" />
            ) : (
              <NumericText className="mt-3 text-4xl font-black tracking-tight text-app-text">
                {formatRupees(balance)}
              </NumericText>
            )}
          </View>
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-app-accent-soft">
            <AppIcon name="wallet-outline" size={21} tone="accent" />
          </View>
        </View>

        <View className="mt-4 flex-row gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add money, coming soon"
            accessibilityHint="Wallet deposits are not available yet."
            accessibilityState={{ disabled: true }}
            className="min-h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-app-border bg-app-raised px-2 opacity-60"
            disabled
          >
            <AppIcon name="plus" size={18} tone="muted" />
            <View>
              <Text className="text-xs font-extrabold text-app-muted">Add money</Text>
              <Text className="mt-0.5 text-[9px] font-semibold text-app-muted">Coming soon</Text>
            </View>
          </Pressable>
          <Button
            className="h-14 flex-1 px-2"
            disabled={loading || Boolean(dataError)}
            icon={<AppIcon name="bank-transfer-out" size={18} tone={loading || Boolean(dataError) ? 'muted' : 'background'} />}
            label="Withdraw"
            onPress={() => {
              setMessage('');
              setShowForm(true);
            }}
          />
        </View>

        <View className="mt-4 flex-row border-t border-app-hairline pt-4">
          <View className="min-w-0 flex-1">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-app-muted">
              Pending withdrawals
            </Text>
            {loading ? (
              <SkeletonBlock className="mt-2 h-4 w-16" />
            ) : (
              <NumericText className="mt-1 text-sm font-extrabold text-app-text">
                {formatRupees(pendingTotal)}
              </NumericText>
            )}
          </View>
          <View className="h-8 w-px bg-app-border" />
          <View className="min-w-0 flex-1 items-end">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-app-muted">Requests</Text>
            {loading ? (
              <SkeletonBlock className="mt-2 h-4 w-8" />
            ) : (
              <NumericText className="mt-1 text-sm font-extrabold text-app-text">{pendingCount}</NumericText>
            )}
          </View>
        </View>
      </Card>

      {showForm ? (
        <Card className="mb-4 p-4">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-base font-extrabold text-app-text">Request a withdrawal</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close withdrawal form"
              className="h-12 w-12 items-center justify-center rounded-full bg-app-raised"
              onPress={() => {
                setShowForm(false);
                setMessage('');
              }}
            >
              <AppIcon name="close" size={18} tone="muted" />
            </Pressable>
          </View>
          <Text className="mb-2 text-xs font-bold text-app-muted">Amount (whole rupees)</Text>
          <TextInput
            accessibilityLabel="Withdrawal amount"
            className="mb-4 h-12 rounded-2xl border border-app-border bg-app-bg px-4 text-app-text"
            keyboardType="number-pad"
            onChangeText={setAmount}
            placeholder="e.g. 500"
            placeholderTextColor={placeholderColor}
            value={amount}
          />
          <Text className="mb-2 text-xs font-bold text-app-muted">UPI ID for manual payout</Text>
          <TextInput
            accessibilityLabel="UPI ID"
            autoCapitalize="none"
            className="mb-4 h-12 rounded-2xl border border-app-border bg-app-bg px-4 text-app-text"
            onChangeText={setUpiId}
            placeholder="name@upi"
            placeholderTextColor={placeholderColor}
            value={upiId}
          />
          {message ? (
            <Text className={`mb-3 text-xs leading-5 ${messageIsError ? 'text-app-red' : 'text-app-green'}`}>
              {message}
            </Text>
          ) : null}
          <Button
            disabled={submittingWithdrawal}
            label={submittingWithdrawal ? 'Sending request…' : 'Send withdrawal request'}
            onPress={() => void submitWithdrawal()}
          />
          <Text className="mt-3 text-center text-[10px] leading-4 text-app-muted">
            This request is stored on the server for admin review. No real payout will be sent.
          </Text>
        </Card>
      ) : null}

      <SectionTitle title="Withdrawal requests" />
      {withdrawals.length ? (
        withdrawals.map((request) => (
          <Card key={request.id} className="mb-4 flex-row items-center justify-between p-4">
            <View className="min-w-0 flex-1 pr-3">
              <NumericText className="text-sm font-extrabold text-app-text">{formatRupees(request.amount)}</NumericText>
              <Text className="mt-1 text-xs text-app-muted">{request.upiId} · {formatShortDate(request.requestedAt)}</Text>
            </View>
            <StatusPill
              label={request.status}
              tone={request.status === 'Paid' ? 'green' : request.status === 'Rejected' ? 'red' : 'accent'}
            />
          </Card>
        ))
      ) : loading ? (
        <View>
          {[0, 1].map((item) => (
            <Card key={`withdrawal-skeleton-${item}`} className="mb-4 flex-row items-center justify-between p-4">
              <View className="gap-2">
                <SkeletonBlock className="h-4 w-20" />
                <SkeletonBlock className="h-3 w-28" />
              </View>
              <SkeletonBlock className="h-6 w-16" />
            </Card>
          ))}
        </View>
      ) : !dataError ? (
        <Card className="flex-row items-center gap-3 p-4">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-app-surface">
            <AppIcon name="bank-transfer-out" size={18} tone="muted" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-semibold text-app-text">No withdrawal requests</Text>
            <Text className="mt-1 text-xs text-app-muted">Withdrawal requests will appear here.</Text>
          </View>
        </Card>
      ) : null}

      <SectionTitle
        title="Wallet activity"
        action={<NumericText className="text-xs font-bold text-app-muted">{transactions.length}</NumericText>}
      />
      {visibleTransactions.map((transaction) => (
        <Card key={transaction.id} className="mb-4 flex-row items-center gap-3 p-4">
          <View
            className={`h-10 w-10 items-center justify-center rounded-xl ${
              transaction.amount >= 0 ? 'bg-app-green/15' : 'bg-app-purple/15'
            }`}
          >
            <AppIcon
              name={transaction.amount >= 0 ? 'arrow-bottom-left' : 'arrow-top-right'}
              size={19}
              tone={transaction.amount >= 0 ? 'green' : 'purple'}
            />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-extrabold text-app-text">{transaction.title}</Text>
            <Text className="mt-1 text-xs text-app-muted">{transaction.detail}</Text>
            <Text className="mt-1 text-[10px] text-app-muted">{formatShortDate(transaction.createdAt)}</Text>
          </View>
          <View className="items-end">
            <NumericText className={`text-sm font-black ${transaction.amount >= 0 ? 'text-app-green' : 'text-app-text'}`}>
              {transaction.amount > 0 ? '+' : ''}{formatRupees(transaction.amount)}
            </NumericText>
            <Text className="mt-1 text-[9px] font-bold uppercase tracking-wider text-app-muted">
              {transaction.status}
            </Text>
          </View>
        </Card>
      ))}
      {loading && transactions.length === 0 ? (
        <View>
          {[0, 1].map((item) => (
            <Card key={`transaction-skeleton-${item}`} className="mb-4 flex-row items-center gap-3 p-4">
              <SkeletonBlock className="h-10 w-10 rounded-xl" />
              <View className="flex-1 gap-2">
                <SkeletonBlock className="h-4 w-32" />
                <SkeletonBlock className="h-3 w-48" />
                <SkeletonBlock className="h-3 w-24" />
              </View>
              <SkeletonBlock className="h-4 w-14" />
            </Card>
          ))}
        </View>
      ) : transactions.length === 0 && !dataError ? (
        <Card className="items-center p-8">
          <AppIcon name="receipt-text-outline" size={30} tone="muted" />
          <Text className="mt-3 text-sm font-extrabold text-app-text">No wallet activity</Text>
          <Text className="mt-1 text-center text-xs text-app-muted">
            Completed payments and wallet updates will appear here.
          </Text>
        </Card>
      ) : null}
      {!loading && transactions.length > visibleTransactionCount ? (
        <Button
          className="mb-3"
          label={`Show more activity (${transactions.length - visibleTransactionCount} remaining)`}
          onPress={() => setVisibleTransactionCount((count) => count + 20)}
          variant="secondary"
        />
      ) : null}
    </Page>
  );
}
