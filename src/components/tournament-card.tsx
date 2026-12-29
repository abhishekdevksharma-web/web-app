import { useCallback, useRef, useState, type ComponentProps } from "react";
import { router, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { SkeletonBlock } from "./ui";
import { formatRupees } from "../lib/format";
import {
  getTournamentMilestone,
  getTournamentStatus,
} from "../lib/tournament-phase";
import { useApp } from "../state/app-state";
import { usePreferences } from "../state/preferences-state";
import type { Tournament } from "../types";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

// Optional metadata fields agar aapke Tournament data mein available hon
type TournamentWithMeta = Tournament & {
  gameFullName?: string;
  map?: string;
  perspective?: string;
  firstPrize?: number;
};

type AccentKey = "purple" | "cyan" | "orange" | "green";

type SurfacePalette = {
  cardShadow: string;
  cardShadowOpacity: number;
  cardBg: string;
  cardBorder: string;
  metricBg: string;
  metricBorder: string;
  metricLabel: string;
  metricSub: string;
  metricValueMuted: string;
  progressTrack: string;
  footerBg: string;
  footerBorder: string;
  ctaBg: string;
  joinedBg: string;
  joinedBorder: string;
  joinedText: string;
  spotOpenDot: string;
  spotFullDot: string;
  registrationOpen: string;
  registrationEnd: string;
  skeletonHeaderBg: string;
  skeletonHeaderBorder: string;
  skeletonTile: string;
  trophyFrame: string;
  trophyFrameBorder: string;
  trophyInner: string;
  trophyShadow: string;
  trophyShadowOpacity: number;
};

type AccentPalette = {
  headerBg: string;
  headerBorder: string;
  primary: string;
  primaryDark: string;
  headerGameText: string;
  titleText: string;
  softPillBg: string;
  softPillBorder: string;
  softPillText: string;
  eventRightBg: string;
  eventBorder: string;
  eventText: string;
  prizeIcon: string;
  ticketColor: string;
  groupColor: string;
  ctaBorder: string;
  ctaText: string;
  icon: IconName;
  trophyFrame: string;
  trophyFrameBorder: string;
  trophyInner: string;
  trophyShadow: string;
};

function useDarkTheme() {
  const { theme } = usePreferences();
  const systemScheme = useColorScheme();
  return theme === "dark" || (theme === "system" && systemScheme === "dark");
}

const LIGHT_SURFACE: SurfacePalette = {
  cardShadow: "#2C1B58",
  cardShadowOpacity: 0.09,
  cardBg: "#FFFFFF",
  cardBorder: "#E0DAEB",
  metricBg: "#FAF9FD",
  metricBorder: "#DCD5EA",
  metricLabel: "#6B657E",
  metricSub: "#6B657E",
  metricValueMuted: "#57516A",
  progressTrack: "#EAE5F4",
  footerBg: "#FFFFFF",
  footerBorder: "#ECE7F4",
  ctaBg: "#FFFFFF",
  joinedBg: "#ECFDF3",
  joinedBorder: "#86EFAC",
  joinedText: "#15803D",
  spotOpenDot: "#1CA858",
  spotFullDot: "#DC2626",
  registrationOpen: "#1CA858",
  registrationEnd: "#E5484D",
  skeletonHeaderBg: "#F3EFF8",
  skeletonHeaderBorder: "#EAE5F3",
  skeletonTile: "#E5E0EE",
  trophyFrame: "#FFFFFF",
  trophyFrameBorder: "#FFFFFF",
  trophyInner: "#F5F3FA",
  trophyShadow: "#3B1E78",
  trophyShadowOpacity: 0.14,
};

const DARK_SURFACE: SurfacePalette = {
  cardShadow: "#000000",
  cardShadowOpacity: 0.42,
  cardBg: "#151A22",
  cardBorder: "#2A2F42",
  metricBg: "#1B212C",
  metricBorder: "#2C3444",
  metricLabel: "#94A3B8",
  metricSub: "#94A3B8",
  metricValueMuted: "#CBD5E1",
  progressTrack: "#2D3648",
  footerBg: "#151A22",
  footerBorder: "#252C38",
  ctaBg: "#1F2633",
  joinedBg: "rgba(16, 185, 129, 0.14)",
  joinedBorder: "rgba(52, 211, 153, 0.45)",
  joinedText: "#34D399",
  spotOpenDot: "#22C55E",
  spotFullDot: "#F87171",
  registrationOpen: "#22C55E",
  registrationEnd: "#F87171",
  skeletonHeaderBg: "#1E2230",
  skeletonHeaderBorder: "#2B3042",
  skeletonTile: "#2A3042",
  trophyFrame: "#2A2342",
  trophyFrameBorder: "#3D3163",
  trophyInner: "#1D1830",
  trophyShadow: "#6D28D9",
  trophyShadowOpacity: 0.28,
};

const LIGHT_ACCENTS: Record<AccentKey, AccentPalette> = {
  purple: {
    headerBg: "#F3EFF8",
    headerBorder: "#EAE5F3",
    primary: "#5B2C91",
    primaryDark: "#4B267E",
    headerGameText: "#4B267E",
    titleText: "#231542",
    softPillBg: "#EFEAF8",
    softPillBorder: "#CBBCE6",
    softPillText: "#4B267E",
    eventRightBg: "#F1ECFA",
    eventBorder: "#6C3FA3",
    eventText: "#231542",
    prizeIcon: "#D4961B",
    ticketColor: "#7849B8",
    groupColor: "#5E3296",
    ctaBorder: "#CFC6E3",
    ctaText: "#4B267E",
    icon: "trophy-award",
    trophyFrame: "#FFFFFF",
    trophyFrameBorder: "#FFFFFF",
    trophyInner: "#F5F3FA",
    trophyShadow: "#3B1E78",
  },
  cyan: {
    headerBg: "#EEF8FB",
    headerBorder: "#DCEEF3",
    primary: "#0E7490",
    primaryDark: "#155E75",
    headerGameText: "#155E75",
    titleText: "#102A3A",
    softPillBg: "#E6F5F9",
    softPillBorder: "#B4DFE9",
    softPillText: "#155E75",
    eventRightBg: "#ECF8FB",
    eventBorder: "#0E7490",
    eventText: "#102A3A",
    prizeIcon: "#D4961B",
    ticketColor: "#0891B2",
    groupColor: "#0E7490",
    ctaBorder: "#BBDDE6",
    ctaText: "#155E75",
    icon: "sword-cross",
    trophyFrame: "#FFFFFF",
    trophyFrameBorder: "#FFFFFF",
    trophyInner: "#F0F8FA",
    trophyShadow: "#0E7490",
  },
  orange: {
    headerBg: "#FDF3EC",
    headerBorder: "#F5E2D4",
    primary: "#C2410C",
    primaryDark: "#9A3412",
    headerGameText: "#9A3412",
    titleText: "#36180B",
    softPillBg: "#FCECE0",
    softPillBorder: "#F1C4A6",
    softPillText: "#9A3412",
    eventRightBg: "#FDF1E8",
    eventBorder: "#C2410C",
    eventText: "#36180B",
    prizeIcon: "#D4961B",
    ticketColor: "#EA580C",
    groupColor: "#C2410C",
    ctaBorder: "#ECCBBB",
    ctaText: "#9A3412",
    icon: "fire",
    trophyFrame: "#FFFFFF",
    trophyFrameBorder: "#FFFFFF",
    trophyInner: "#FCF4EE",
    trophyShadow: "#C2410C",
  },
  green: {
    headerBg: "#EFF8F2",
    headerBorder: "#DCEFE3",
    primary: "#15803D",
    primaryDark: "#166534",
    headerGameText: "#166534",
    titleText: "#122E1E",
    softPillBg: "#E6F5EB",
    softPillBorder: "#B6DFC3",
    softPillText: "#166534",
    eventRightBg: "#ECF8F0",
    eventBorder: "#15803D",
    eventText: "#122E1E",
    prizeIcon: "#D4961B",
    ticketColor: "#16A34A",
    groupColor: "#15803D",
    ctaBorder: "#BBDCC5",
    ctaText: "#166534",
    icon: "shield-star",
    trophyFrame: "#FFFFFF",
    trophyFrameBorder: "#FFFFFF",
    trophyInner: "#F1F9F4",
    trophyShadow: "#15803D",
  },
};

const DARK_ACCENTS: Record<AccentKey, AccentPalette> = {
  purple: {
    headerBg: "#201A33",
    headerBorder: "#332852",
    primary: "#7C3AED",
    primaryDark: "#C4B5FD",
    headerGameText: "#C4B5FD",
    titleText: "#F8FAFC",
    softPillBg: "#281F42",
    softPillBorder: "#5B4394",
    softPillText: "#DDD6FE",
    eventRightBg: "#261E3D",
    eventBorder: "#6D4BB8",
    eventText: "#F1ECFA",
    prizeIcon: "#FBBF24",
    ticketColor: "#A78BFA",
    groupColor: "#A78BFA",
    ctaBorder: "#4C3D7A",
    ctaText: "#DDD6FE",
    icon: "trophy-award",
    trophyFrame: "#2A2342",
    trophyFrameBorder: "#3D3163",
    trophyInner: "#1D1830",
    trophyShadow: "#6D28D9",
  },
  cyan: {
    headerBg: "#0F2630",
    headerBorder: "#1D4252",
    primary: "#0891B2",
    primaryDark: "#67E8F9",
    headerGameText: "#67E8F9",
    titleText: "#F8FAFC",
    softPillBg: "#13313E",
    softPillBorder: "#1F5D73",
    softPillText: "#CFFAFE",
    eventRightBg: "#122D38",
    eventBorder: "#0E7490",
    eventText: "#ECFEFF",
    prizeIcon: "#FBBF24",
    ticketColor: "#22D3EE",
    groupColor: "#67E8F9",
    ctaBorder: "#1F5D73",
    ctaText: "#CFFAFE",
    icon: "sword-cross",
    trophyFrame: "#183440",
    trophyFrameBorder: "#255366",
    trophyInner: "#10242D",
    trophyShadow: "#0891B2",
  },
  orange: {
    headerBg: "#2D1B12",
    headerBorder: "#4D2C1D",
    primary: "#EA580C",
    primaryDark: "#FDBA74",
    headerGameText: "#FDBA74",
    titleText: "#F8FAFC",
    softPillBg: "#382217",
    softPillBorder: "#7C3A1E",
    softPillText: "#FFEDD5",
    eventRightBg: "#331F15",
    eventBorder: "#C2410C",
    eventText: "#FFF7ED",
    prizeIcon: "#FBBF24",
    ticketColor: "#FB923C",
    groupColor: "#FDBA74",
    ctaBorder: "#7C3A1E",
    ctaText: "#FFEDD5",
    icon: "fire",
    trophyFrame: "#382319",
    trophyFrameBorder: "#5E3926",
    trophyInner: "#241610",
    trophyShadow: "#EA580C",
  },
  green: {
    headerBg: "#12291D",
    headerBorder: "#1F4A33",
    primary: "#16A34A",
    primaryDark: "#86EFAC",
    headerGameText: "#86EFAC",
    titleText: "#F8FAFC",
    softPillBg: "#163324",
    softPillBorder: "#266141",
    softPillText: "#DCFCE7",
    eventRightBg: "#153022",
    eventBorder: "#15803D",
    eventText: "#F0FDF4",
    prizeIcon: "#FBBF24",
    ticketColor: "#4ADE80",
    groupColor: "#86EFAC",
    ctaBorder: "#266141",
    ctaText: "#DCFCE7",
    icon: "shield-star",
    trophyFrame: "#193627",
    trophyFrameBorder: "#285940",
    trophyInner: "#10241A",
    trophyShadow: "#16A34A",
  },
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const GAME_FULL_NAMES: Record<string, string> = {
  BGMI: "BATTLEGROUNDS MOBILE INDIA",
};

function formatDateTimeParts(
  day: number,
  monthIndex: number,
  hours24: number,
  minutes: number,
) {
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  const time = `${hours12}:${String(minutes).padStart(2, "0")} ${period}`;
  return `${day} ${MONTHS[monthIndex]}, ${time}`;
}

function formatStartTime(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return value;

  const timeOnly = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (timeOnly) {
    const hours24 = Number(timeOnly[1]);
    const minutes = Number(timeOnly[2]);
    if (hours24 <= 23 && minutes <= 59) {
      const period = hours24 >= 12 ? "PM" : "AM";
      const hours12 = hours24 % 12 || 12;
      return `${hours12}:${String(minutes).padStart(2, "0")} ${period}`;
    }
  }

  const isoWithTz =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;
  if (isoWithTz.test(trimmed)) {
    const normalized = trimmed
      .replace(" ", "T")
      .replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    const date = new Date(normalized);
    if (!Number.isNaN(date.getTime())) {
      const istDate = new Date(date.getTime() + 330 * 60 * 1000);
      return formatDateTimeParts(
        istDate.getUTCDate(),
        istDate.getUTCMonth(),
        istDate.getUTCHours(),
        istDate.getUTCMinutes(),
      );
    }
  }

  const localIso = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/,
  );
  if (localIso) {
    const monthIndex = Number(localIso[2]) - 1;
    const day = Number(localIso[3]);
    const hours24 = Number(localIso[4]);
    const minutes = Number(localIso[5]);
    if (
      monthIndex >= 0 &&
      monthIndex <= 11 &&
      day >= 1 &&
      day <= 31 &&
      hours24 <= 23 &&
      minutes <= 59
    ) {
      return formatDateTimeParts(day, monthIndex, hours24, minutes);
    }
  }

  const prettyDateTime = trimmed.match(
    /^(\d{1,2})\s+([A-Za-z]{3})\s+\d{4},?\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i,
  );
  if (prettyDateTime) {
    const day = Number(prettyDateTime[1]);
    const month = prettyDateTime[2];
    const hour = Number(prettyDateTime[3]);
    const mins = prettyDateTime[4];
    const period = prettyDateTime[5].toUpperCase();
    return `${day} ${month}, ${hour}:${mins} ${period}`;
  }

  return trimmed;
}

function getStatusPillConfig(status: string, isDark: boolean) {
  const lower = status.trim().toLowerCase();

  if (lower === "live") {
    return {
      label: "Live",
      bg: "#DC2626",
      borderColor: "transparent",
      dot: "#FFE4E6",
      dotHalo: "rgba(255, 228, 230, 0.35)",
      text: "#FFFFFF",
      shadowColor: "#DC2626",
      hasGlow: true,
    };
  }

  if (lower === "registration open") {
    return {
      label: "Registration Open",
      bg: "#1A8C4E",
      borderColor: "transparent",
      dot: "#74FFA8",
      dotHalo: "rgba(116, 255, 168, 0.30)",
      text: "#FFFFFF",
      shadowColor: "#1A8C4E",
      hasGlow: true,
    };
  }

  if (lower === "payment open") {
    return {
      label: "Payment Open",
      bg: "#0891B2",
      borderColor: "transparent",
      dot: "#CFFAFE",
      dotHalo: "rgba(207, 250, 254, 0.30)",
      text: "#FFFFFF",
      shadowColor: "#0891B2",
      hasGlow: true,
    };
  }

  if (lower === "upcoming") {
    return {
      label: "Upcoming",
      bg: isDark ? "#7C3AED" : "#5B2C91",
      borderColor: "transparent",
      dot: "#EDE9FE",
      dotHalo: "rgba(237, 233, 254, 0.28)",
      text: "#FFFFFF",
      shadowColor: isDark ? "#7C3AED" : "#5B2C91",
      hasGlow: true,
    };
  }

  if (lower === "cancelled") {
    return {
      label: "Cancelled",
      bg: isDark ? "rgba(239, 68, 68, 0.18)" : "rgba(220, 38, 38, 0.12)",
      borderColor: isDark
        ? "rgba(248, 113, 113, 0.45)"
        : "rgba(220, 38, 38, 0.45)",
      dot: isDark ? "#F87171" : "#DC2626",
      dotHalo: isDark ? "rgba(248, 113, 113, 0.20)" : "rgba(220, 38, 38, 0.18)",
      text: isDark ? "#F87171" : "#DC2626",
      shadowColor: "transparent",
      hasGlow: false,
    };
  }

  if (
    lower === "payment closed" ||
    lower === "registration closed" ||
    lower === "completed"
  ) {
    const label =
      lower === "payment closed"
        ? "Payment Closed"
        : lower === "registration closed"
          ? "Registration Closed"
          : "Completed";

    return {
      label,
      bg: isDark ? "#222736" : "#F1EFF6",
      borderColor: isDark ? "#363D52" : "#DDD8E8",
      dot: isDark ? "#94A3B8" : "#756E87",
      dotHalo: isDark
        ? "rgba(148, 163, 184, 0.18)"
        : "rgba(117, 110, 135, 0.15)",
      text: isDark ? "#CBD5E1" : "#625C72",
      shadowColor: "transparent",
      hasGlow: false,
    };
  }

  return {
    label: status.trim() || "Unknown",
    bg: isDark ? "#7C3AED" : "#5B2C91",
    borderColor: "transparent",
    dot: "#EDE9FE",
    dotHalo: "rgba(237, 233, 254, 0.28)",
    text: "#FFFFFF",
    shadowColor: isDark ? "#7C3AED" : "#5B2C91",
    hasGlow: true,
  };
}

function compactMilestoneLabel(label: string) {
  const lower = label.trim().toLowerCase();
  if (lower.includes("registration") && lower.includes("open")) return "Reg:";
  if (lower.includes("registration") && lower.includes("close"))
    return "Closes:";
  if (lower.includes("payment") && lower.includes("open")) return "Pay:";
  if (lower.includes("payment") && lower.includes("close")) return "Due:";
  if (lower.includes("live") || lower.includes("start")) return "Start:";
  if (lower.includes("cancel")) return "Off";
  if (lower.includes("end") || lower.includes("complete")) return "Ended";
  const first = label.trim().split(/\s+/)[0] || label;
  return first.endsWith(":") ? first : `${first}:`;
}

function getSlotsUnit(format: string) {
  const lower = format.trim().toLowerCase();
  if (lower.includes("squad")) return "Squads";
  if (lower.includes("duo")) return "Duos";
  if (lower.includes("solo")) return "Players";
  return "Teams";
}

function getEntrySubtitle(format: string) {
  const lower = format.trim().toLowerCase();
  if (lower.includes("squad")) return "Per Team / Squad";
  if (lower.includes("duo")) return "Per Duo";
  if (lower.includes("solo")) return "Per Player";
  return `Per ${format}`;
}

const trophyStarIcon = require("../../assets/images/trophy-star.png");

export function TrophyBadge({
  compact = false,
  accent = "purple",
  isDark: isDarkProp,
}: {
  compact?: boolean;
  accent?: AccentKey;
  isDark?: boolean;
}) {
  const appIsDark = useDarkTheme();
  const isDark = isDarkProp ?? appIsDark;
  const surface = isDark ? DARK_SURFACE : LIGHT_SURFACE;
  const accentPalette = (isDark ? DARK_ACCENTS : LIGHT_ACCENTS)[accent];

  const size = compact ? 56 : 70;
  const radius = compact ? 16 : 20;
  const frameWidth = compact ? 4 : 5;
  const innerRadius = radius - frameWidth;
  const iconSize = compact ? 38 : 48;

  return (
    <View
      style={[
        TrophyBadgeStyle.outerShadow,
        {
          width: size,
          height: size,
          borderRadius: radius,
          padding: frameWidth,
          backgroundColor: accentPalette.trophyFrame,
          borderWidth: 1,
          borderColor: accentPalette.trophyFrameBorder,
          shadowColor: accentPalette.trophyShadow,
          shadowOpacity: surface.trophyShadowOpacity,
        },
      ]}
    >
      <View
        style={[
          TrophyBadgeStyle.innerTile,
          {
            borderRadius: innerRadius,
            backgroundColor: accentPalette.trophyInner,
          },
        ]}
      >
        <Image
          source={trophyStarIcon}
          style={{ width: iconSize, height: iconSize }}
          resizeMode="contain"
        />
      </View>
    </View>
  );
}

const TrophyBadgeStyle = StyleSheet.create({
  outerShadow: {
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 6,
  },
  innerTile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

export function TournamentCardSkeleton() {
  const isDark = useDarkTheme();
  const surface = isDark ? DARK_SURFACE : LIGHT_SURFACE;

  return (
    <View
      accessible
      accessibilityLabel="Loading tournament"
      style={[
        styles.cardShadow,
        {
          marginBottom: 16,
          backgroundColor: surface.cardBg,
          shadowColor: surface.cardShadow,
          shadowOpacity: surface.cardShadowOpacity,
        },
      ]}
    >
      <View
        style={[
          styles.cardInner,
          {
            backgroundColor: surface.cardBg,
            borderColor: surface.cardBorder,
          },
        ]}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: surface.skeletonHeaderBg,
            borderBottomWidth: 1,
            borderBottomColor: surface.skeletonHeaderBorder,
            paddingHorizontal: 18,
            paddingVertical: 16,
          }}
        >
          <View className="flex-1 pr-3">
            <View className="mb-3 flex-row items-center gap-2.5">
              <SkeletonBlock className="h-6 w-20 rounded-full" />
              <SkeletonBlock className="h-3.5 w-40 rounded" />
            </View>
            <SkeletonBlock className="h-6 w-3/4 rounded" />
            <View className="mt-3 flex-row gap-2">
              <SkeletonBlock className="h-7 w-20 rounded-full" />
              <SkeletonBlock className="h-7 w-28 rounded-full" />
              <SkeletonBlock className="h-7 w-40 rounded-full" />
            </View>
          </View>
          <View
            style={[
              styles.trophyBadgeSkeleton,
              { backgroundColor: surface.skeletonTile },
            ]}
          />
        </View>

        <View
          style={{
            flexDirection: "row",
            gap: 10,
            paddingHorizontal: 16,
            paddingVertical: 16,
            backgroundColor: surface.cardBg,
          }}
        >
          {[0, 1, 2].map((item) => (
            <View
              key={item}
              style={[
                styles.metricBox,
                styles.metricBoxShadow,
                {
                  backgroundColor: surface.metricBg,
                  borderColor: surface.metricBorder,
                  shadowColor: surface.cardShadow,
                  shadowOpacity: isDark ? 0.25 : 0.04,
                },
              ]}
            >
              <View className="flex-row items-center gap-2">
                <SkeletonBlock className="h-7 w-7 rounded-lg" />
                <View className="flex-1 gap-1.5">
                  <SkeletonBlock className="h-2.5 w-12 rounded" />
                  <SkeletonBlock className="h-4 w-16 rounded" />
                  <SkeletonBlock className="h-2.5 w-20 rounded" />
                </View>
              </View>
            </View>
          ))}
        </View>

        <View
          style={[
            styles.footer,
            {
              backgroundColor: surface.footerBg,
              borderTopColor: surface.footerBorder,
            },
          ]}
        >
          <SkeletonBlock className="h-4 w-36 rounded" />
          <SkeletonBlock className="h-9 w-28 rounded-[10px]" />
        </View>
      </View>
    </View>
  );
}

export function TournamentCard({
  tournament,
  joined,
}: {
  tournament: Tournament;
  joined: boolean;
}) {
  const { now } = useApp();
  const isDark = useDarkTheme();
  const { width } = useWindowDimensions();
  const navigationInProgress = useRef(false);
  const [openingTournament, setOpeningTournament] = useState(false);
  const isCompact = width < 480;

  useFocusEffect(
    useCallback(() => {
      navigationInProgress.current = false;
      setOpeningTournament(false);
    }, []),
  );

  const surface = isDark ? DARK_SURFACE : LIGHT_SURFACE;
  const accentMap = isDark ? DARK_ACCENTS : LIGHT_ACCENTS;
  const accentKey: AccentKey =
    tournament.accent in accentMap ? tournament.accent : "purple";
  const accent = accentMap[accentKey];

  const meta = tournament as TournamentWithMeta;
  const status = getTournamentStatus(tournament, now);
  const milestone = getTournamentMilestone(tournament, status);
  const statusPill = getStatusPillConfig(status, isDark);
  const compactTime = formatStartTime(milestone.time);
  const shortMilestone = compactMilestoneLabel(milestone.label);

  const spotsLeft = Math.max(0, tournament.capacity - tournament.registered);
  const fillPercent =
    tournament.capacity > 0
      ? Math.min(
          100,
          Math.round((tournament.registered / tournament.capacity) * 100),
        )
      : 0;

  const gameKey = tournament.game.trim().toUpperCase();
  const gameSubtitle =
    meta.gameFullName?.trim().toUpperCase() || GAME_FULL_NAMES[gameKey] || "";
  const gameHeaderText = gameSubtitle
    ? `${gameKey} • ${gameSubtitle}`
    : gameKey;

  const locationTag = [meta.perspective, meta.map]
    .filter((item): item is string => Boolean(item && item.trim()))
    .map((item) => item.trim().toUpperCase())
    .join(" • ");

  const slotsUnit = getSlotsUnit(tournament.format);
  const entrySubtitle = getEntrySubtitle(tournament.format);
  const openTournament = () => {
    if (navigationInProgress.current) return;
    navigationInProgress.current = true;
    setOpeningTournament(true);
    router.navigate(`/tournament/${tournament.id}`);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tournament.title}, ${tournament.game}, ${status}, prize ${formatRupees(tournament.prizePool)}, ${milestone.label} ${compactTime}`}
      className="mb-4 active:opacity-90"
      disabled={openingTournament}
      onPress={openTournament}
    >
      {/* Outer view carries shadow (no overflow: hidden so iOS doesn't clip it) */}
      <View
        style={[
          styles.cardShadow,
          {
            backgroundColor: surface.cardBg,
            shadowColor: surface.cardShadow,
            shadowOpacity: surface.cardShadowOpacity,
          },
        ]}
      >
        <View
          style={[
            styles.cardInner,
            {
              backgroundColor: surface.cardBg,
              borderColor: surface.cardBorder,
            },
          ]}
        >
          {/* Header Section */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: accent.headerBg,
              borderBottomWidth: 1,
              borderBottomColor: accent.headerBorder,
              paddingHorizontal: isCompact ? 14 : 18,
              paddingVertical: isCompact ? 14 : 16,
            }}
          >
            <View style={{ flex: 1, paddingRight: isCompact ? 10 : 16 }}>
              {/* Status Pill + Short Game Pill Row */}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: isCompact ? 6 : 8,
                  marginBottom: gameSubtitle
                    ? isCompact
                      ? 6
                      : 8
                    : isCompact
                      ? 8
                      : 10,
                }}
              >
                {/* Status Pill */}
                <View
                  style={[
                    styles.statusPill,
                    {
                      flexShrink: 0,
                      backgroundColor: statusPill.bg,
                      borderColor: statusPill.borderColor,
                      borderWidth:
                        statusPill.borderColor === "transparent" ? 0 : 1,
                    },
                    statusPill.hasGlow && {
                      shadowColor: statusPill.shadowColor,
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: isDark ? 0.45 : 0.3,
                      shadowRadius: 6,
                      elevation: 4,
                    },
                  ]}
                >
                  <View
                    accessibilityElementsHidden
                    style={[
                      styles.statusDotHalo,
                      { backgroundColor: statusPill.dotHalo },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDotCore,
                        { backgroundColor: statusPill.dot },
                      ]}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: isCompact ? 10 : 11,
                      fontWeight: "800",
                      letterSpacing: 0.6,
                      textTransform: "uppercase",
                      color: statusPill.text,
                    }}
                  >
                    {statusPill.label}
                  </Text>
                </View>

                {/* Short Game Name Pill */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    flexShrink: 0,
                    borderRadius: 999,
                    borderWidth: 1,
                    paddingHorizontal: isCompact ? 8 : 10,
                    paddingVertical: isCompact ? 4 : 5,
                    backgroundColor: accent.softPillBg,
                    borderColor: accent.softPillBorder,
                  }}
                >
                  <MaterialCommunityIcons
                    name="gamepad-variant"
                    size={isCompact ? 12 : 13}
                    color={accent.primaryDark}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: isCompact ? 10 : 11,
                      fontWeight: "800",
                      letterSpacing: 0.4,
                      textTransform: "uppercase",
                      color: accent.softPillText,
                    }}
                  >
                    {gameKey}
                  </Text>
                </View>
              </View>

              {/* Game Full Name */}
              {gameSubtitle ? (
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: isCompact ? 9.5 : 10.5,
                    fontWeight: "700",
                    letterSpacing: 0.6,
                    textTransform: "uppercase",
                    color: accent.headerGameText,
                    opacity: 0.85,
                    marginBottom: isCompact ? 3 : 4,
                  }}
                >
                  {gameSubtitle}
                </Text>
              ) : null}

              {/* Title */}
              <Text
                numberOfLines={1}
                style={{
                  fontSize: isCompact ? 19 : 23,
                  fontWeight: "800",
                  letterSpacing: -0.3,
                  color: accent.titleText,
                }}
              >
                {tournament.title}
              </Text>

              {/* Badges Row */}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: isCompact ? 6 : 8,
                  marginTop: isCompact ? 10 : 12,
                }}
              >
                {/* Format Pill */}
                <View
                  style={[
                    styles.formatPill,
                    { backgroundColor: accent.primary },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="account-group"
                    size={isCompact ? 12 : 14}
                    color="#FFFFFF"
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: isCompact ? 10 : 11,
                      fontWeight: "800",
                      letterSpacing: 0.4,
                      textTransform: "uppercase",
                      color: "#FFFFFF",
                    }}
                  >
                    {tournament.format}
                  </Text>
                </View>

                {/* Perspective & Map Pill (only shown when map/perspective exists) */}
                {locationTag ? (
                  <View
                    style={[
                      styles.locationPill,
                      {
                        backgroundColor: accent.softPillBg,
                        borderColor: accent.softPillBorder,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="map-marker"
                      size={isCompact ? 12 : 14}
                      color={accent.primaryDark}
                    />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: isCompact ? 10 : 11,
                        fontWeight: "800",
                        letterSpacing: 0.4,
                        textTransform: "uppercase",
                        color: accent.softPillText,
                      }}
                    >
                      {locationTag}
                    </Text>
                  </View>
                ) : null}

                {/* Split Milestone Time Pill */}
                <View
                  style={[
                    styles.timePill,
                    {
                      borderColor: accent.eventBorder,
                      backgroundColor: accent.eventRightBg,
                    },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: isCompact ? 8 : 10,
                      paddingVertical: isCompact ? 5 : 6,
                      backgroundColor: accent.primary,
                    }}
                  >
                    <MaterialCommunityIcons
                      name="clock-outline"
                      size={isCompact ? 12 : 14}
                      color="#FFFFFF"
                    />
                    <Text
                      style={{
                        fontSize: isCompact ? 10 : 11,
                        fontWeight: "800",
                        letterSpacing: 0.3,
                        textTransform: "uppercase",
                        color: "#FFFFFF",
                      }}
                    >
                      {shortMilestone}
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{
                      paddingHorizontal: isCompact ? 9 : 11,
                      paddingVertical: isCompact ? 5 : 6,
                      fontSize: isCompact ? 10 : 11.5,
                      fontWeight: "700",
                      color: accent.eventText,
                    }}
                  >
                    {compactTime}
                  </Text>
                </View>
              </View>
            </View>

            {/* Right Floating Trophy Tile */}
            <TrophyBadge
              compact={isCompact}
              accent={accentKey}
              isDark={isDark}
            />
          </View>

          {/* Segmented Metric Boxes */}
          <View
            style={{
              flexDirection: "row",
              gap: isCompact ? 7 : 11,
              paddingHorizontal: isCompact ? 12 : 16,
              paddingVertical: isCompact ? 12 : 15,
              backgroundColor: surface.cardBg,
            }}
          >
            {/* Box 1: Prize Pool */}
            <View
              style={[
                styles.metricBox,
                styles.metricBoxShadow,
                {
                  backgroundColor: surface.metricBg,
                  borderColor: surface.metricBorder,
                  shadowColor: surface.cardShadow,
                  shadowOpacity: isDark ? 0.25 : 0.04,
                  paddingHorizontal: isCompact ? 8 : 13,
                  paddingVertical: isCompact ? 9 : 12,
                },
              ]}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: isCompact ? 6 : 11,
                }}
              >
                <MaterialCommunityIcons
                  name="trophy"
                  size={isCompact ? 20 : 31}
                  color={accent.prizeIcon}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.metricLabel,
                      {
                        fontSize: isCompact ? 8.5 : 10.5,
                        color: surface.metricLabel,
                      },
                    ]}
                  >
                    Prize Pool
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.metricValue,
                      {
                        fontSize: isCompact ? 14 : 19,
                        color: accent.titleText,
                      },
                    ]}
                  >
                    {formatRupees(tournament.prizePool)}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      columnGap: 10,
                      rowGap: 1,
                      marginTop: 2,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.metricSubText,
                        {
                          fontSize: isCompact ? 8.5 : 10.5,
                          color: surface.metricSub,
                        },
                      ]}
                    >
                      Total Pool
                    </Text>
                    {typeof meta.firstPrize === "number" ? (
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.metricSubText,
                          {
                            fontSize: isCompact ? 8.5 : 10.5,
                            color: surface.metricValueMuted,
                          },
                        ]}
                      >
                        1st Prize: {formatRupees(meta.firstPrize)}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            </View>

            {/* Box 2: Entry Fee */}
            <View
              style={[
                styles.metricBox,
                styles.metricBoxShadow,
                {
                  backgroundColor: surface.metricBg,
                  borderColor: surface.metricBorder,
                  shadowColor: surface.cardShadow,
                  shadowOpacity: isDark ? 0.25 : 0.04,
                  paddingHorizontal: isCompact ? 8 : 13,
                  paddingVertical: isCompact ? 9 : 12,
                },
              ]}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: isCompact ? 6 : 11,
                }}
              >
                <MaterialCommunityIcons
                  name="ticket-confirmation"
                  size={isCompact ? 20 : 30}
                  color={accent.ticketColor}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.metricLabel,
                      {
                        fontSize: isCompact ? 8.5 : 10.5,
                        color: surface.metricLabel,
                      },
                    ]}
                  >
                    Entry Fee
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.metricValue,
                      {
                        fontSize: isCompact ? 14 : 19,
                        color: accent.titleText,
                      },
                    ]}
                  >
                    {tournament.entryFee === 0
                      ? "Free"
                      : formatRupees(tournament.entryFee)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.metricSubText,
                      {
                        fontSize: isCompact ? 8.5 : 10.5,
                        color: surface.metricSub,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {entrySubtitle}
                  </Text>
                </View>
              </View>
            </View>

            {/* Box 3: Slots */}
            <View
              style={[
                styles.metricBox,
                styles.metricBoxShadow,
                {
                  backgroundColor: surface.metricBg,
                  borderColor: surface.metricBorder,
                  shadowColor: surface.cardShadow,
                  shadowOpacity: isDark ? 0.25 : 0.04,
                  justifyContent: "space-between",
                  paddingHorizontal: isCompact ? 8 : 13,
                  paddingVertical: isCompact ? 9 : 12,
                },
              ]}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: isCompact ? 6 : 10,
                }}
              >
                <MaterialCommunityIcons
                  name="account-group"
                  size={isCompact ? 20 : 30}
                  color={accent.groupColor}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.metricLabel,
                      {
                        fontSize: isCompact ? 8.5 : 10.5,
                        color: surface.metricLabel,
                      },
                    ]}
                  >
                    Slots
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{ marginTop: 1 }}
                  >
                    <Text
                      style={[
                        styles.metricValue,
                        {
                          fontSize: isCompact ? 13 : 18,
                          color: accent.titleText,
                        },
                      ]}
                    >
                      {tournament.registered} / {tournament.capacity}
                    </Text>
                    <Text
                      style={{
                        fontSize: isCompact ? 9 : 11.5,
                        fontWeight: "600",
                        color: surface.metricValueMuted,
                      }}
                    >
                      {` ${slotsUnit}`}
                    </Text>
                  </Text>
                </View>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: isCompact ? 6 : 10,
                  marginTop: isCompact ? 7 : 9,
                }}
              >
                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: surface.progressTrack },
                  ]}
                >
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${fillPercent}%`,
                        backgroundColor: accent.primary,
                      },
                    ]}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: isCompact ? 8.5 : 10.5,
                    fontWeight: "600",
                    color: surface.metricValueMuted,
                  }}
                >
                  {spotsLeft} left
                </Text>
              </View>
            </View>
          </View>

          {/* Footer Section */}
          <View
            style={[
              styles.footer,
              {
                backgroundColor: surface.footerBg,
                borderTopColor: surface.footerBorder,
                paddingHorizontal: isCompact ? 14 : 18,
                paddingVertical: isCompact ? 10 : 12,
              },
            ]}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                flexShrink: 1,
              }}
            >
              <MaterialCommunityIcons
                name="account-group"
                size={isCompact ? 16 : 18}
                color={accent.groupColor}
              />
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor:
                    spotsLeft > 0 ? surface.spotOpenDot : surface.spotFullDot,
                }}
              />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: isCompact ? 12 : 13.5,
                  fontWeight: "500",
                  color: accent.titleText,
                }}
              >
                {spotsLeft === 0
                  ? "All spots full"
                  : `${spotsLeft} spots remaining`}
              </Text>
            </View>

            <View
              style={[
                styles.ctaButton,
                {
                  shadowColor: surface.cardShadow,
                  shadowOpacity: isDark ? 0.3 : 0.07,
                },
                joined
                  ? {
                      backgroundColor: surface.joinedBg,
                      borderColor: surface.joinedBorder,
                    }
                  : {
                      backgroundColor: surface.ctaBg,
                      borderColor: accent.ctaBorder,
                    },
              ]}
            >
              <Text
                style={{
                  fontSize: isCompact ? 12 : 13.5,
                  fontWeight: "700",
                  color: joined ? surface.joinedText : accent.ctaText,
                }}
              >
                {joined ? "You’re in" : "View details"}
              </Text>
              <MaterialCommunityIcons
                name={joined ? "check-circle" : "arrow-right"}
                size={isCompact ? 14 : 16}
                color={joined ? surface.joinedText : accent.ctaText}
              />
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardShadow: {
    borderRadius: 22,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
    elevation: 4,
  },
  cardInner: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  statusDotHalo: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  statusDotCore: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  formatPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 2,
  },
  locationPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  timePill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
  },
  trophyBadgeSkeleton: {
    width: 68,
    height: 68,
    borderRadius: 18,
  },
  metricBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
  },
  metricBoxShadow: {
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 1,
  },
  metricLabel: {
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  metricValue: {
    fontWeight: "800",
    letterSpacing: -0.2,
    marginTop: 1,
  },
  metricSubText: {
    fontWeight: "500",
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
});
