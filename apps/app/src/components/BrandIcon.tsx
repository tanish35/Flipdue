import React, { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from "react-native-svg";
import { PRESET_BY_KEY, faviconUrl } from "@cadence/shared";
import { SHADOWS } from "../theme";

interface BrandIconProps {
  iconKey: string;
  name: string;
  bg?: string;
  iconUrl?: string | null;
  size?: number;
  withShadow?: boolean;
  borderWidth?: number;
  borderColor?: string;
}

export function BrandIcon({
  iconKey,
  name,
  bg,
  iconUrl,
  size = 32,
  withShadow = false,
  borderWidth = 0,
  borderColor = "#FFFFFF",
}: BrandIconProps) {
  const preset = PRESET_BY_KEY.get(iconKey);
  const resolvedBg = iconKey === "spotify" ? "#0F0F0F" : bg || preset?.bg || "#27272A";
  const radius = Math.round(size * 0.27);
  const inner = Math.round(size * 0.62);
  const logo = iconUrl?.startsWith("https://") ? iconUrl : preset?.domain ? faviconUrl(preset.domain) : null;
  // A logo that will not load falls back to the initials.
  const [failed, setFailed] = useState<string | null>(null);
  const showLogo = logo !== null && logo !== failed;

  const isLight =
    resolvedBg.toUpperCase() === "#FFFFFF" || resolvedBg.toUpperCase() === "#FFF" || resolvedBg.toUpperCase() === "#FAFAFA";

  const renderMark = () => {
    if (showLogo) {
      return (
        <Image
          source={{ uri: logo }}
          onError={() => setFailed(logo)}
          resizeMode="contain"
          style={{ width: inner + size * 0.1, height: inner + size * 0.1, borderRadius: radius / 2 }}
        />
      );
    }

    switch (iconKey) {
      case "spotify":
        return (
          <Svg width={size * 0.76} height={size * 0.76} viewBox="0 0 24 24">
            <Path
              d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"
              fill="#1ED760"
            />
          </Svg>
        );
      case "figma":
        return (
          <Svg width={size * 0.5} height={size * 0.75} viewBox="0 0 16 24">
            <Path d="M4 0h4v8H4a4 4 0 0 1 0-8z" fill="#F24E1E" />
            <Path d="M8 0h4a4 4 0 0 1 0 8H8V0z" fill="#FF7262" />
            <Path d="M4 8h4v8H4a4 4 0 0 1 0-8z" fill="#A259FF" />
            <Circle cx="12" cy="12" r="4" fill="#1ABCFE" />
            <Path d="M4 16h4v4a4 4 0 1 1-4-4z" fill="#0ACF83" />
          </Svg>
        );
      case "netflix":
        return (
          <Svg width={size * 0.42} height={size * 0.66} viewBox="0 0 14 22">
            <Path d="M0 0h4.6v22H0z" fill="#B1060F" />
            <Path d="M9.4 0H14v22H9.4z" fill="#B1060F" />
            <Path d="M0 0h4.6L14 22H9.4L0 0z" fill="#E50914" />
          </Svg>
        );
      case "notion":
        return (
          <Svg width={size * 0.78} height={size * 0.78} viewBox="0 0 24 24">
            <Path
              d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"
              fill="#0A0A0A"
            />
          </Svg>
        );
      case "google-one":
        return (
          <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 24 24">
            <Path d="M14 10v11" stroke="#4285F4" strokeWidth="4" strokeLinecap="round" />
            <Path d="M14 9v6.6" stroke="#34A853" strokeWidth="4" />
            <Path d="M8.2 7.4L14 3.4" stroke="#EA4335" strokeWidth="4" strokeLinecap="round" />
            <Path d="M11.6 5L14 3.4V11.4" stroke="#FBBC04" strokeWidth="4" strokeLinejoin="round" fill="none" />
          </Svg>
        );
      case "dropbox":
        return (
          <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24">
            <Path
              d="M6 1.807L0 5.629l6 3.822 6.001-3.822L6 1.807zM18 1.807l-6 3.822 6 3.822 6-3.822-6-3.822zM0 13.274l6 3.822 6.001-3.822L6 9.452l-6 3.822zM18 9.452l-6 3.822 6 3.822 6-3.822-6-3.822zM6 18.371l6.001 3.822 6-3.822-6-3.822L6 18.371z"
              fill="#FFFFFF"
            />
          </Svg>
        );
      case "icloud":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M6.8 18h10.8a4.2 4.2 0 0 0 .5-8.37A5.6 5.6 0 0 0 7.2 8.9 4.6 4.6 0 0 0 6.8 18z"
              fill="#FFFFFF"
            />
          </Svg>
        );
      case "youtube":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M9.2 7.2l8 4.8-8 4.8V7.2z" fill="#FFFFFF" />
          </Svg>
        );
      case "apple-music":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M17.5 4.2v10.6a2.8 2.8 0 1 1-1.8-2.6V8.1l-6.6 1.5v6.8a2.8 2.8 0 1 1-1.8-2.6V6.6l10.2-2.4z"
              fill="#FFFFFF"
            />
          </Svg>
        );
      case "apple-one":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M16.1 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8s-1.6-.7-2.7-.7c-1.4 0-2.7.8-3.4 2-.7 1.3-1.1 3.7.4 6.2.7 1.1 1.6 2.4 2.7 2.3 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1.1 2.6-2.2.8-1.2 1.2-2.4 1.2-2.4-.1-.1-2.1-.8-2.1-3.2zM14 6.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z"
              fill="#FFFFFF"
            />
          </Svg>
        );
      case "prime":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M4 14.5c4.5 3.6 11.5 3.6 16-.2" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" fill="none" />
            <Path d="M17.2 13.6l3.3.2-.6 3.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M8 9.2h8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          </Svg>
        );
      case "disney-plus":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M4 12.2c2.8-4.2 10.6-5.2 14.6-1.4" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" fill="none" />
            <Path d="M11 9.5v8.5M7 13.8h8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          </Svg>
        );
      case "hbo-max":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="7" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />
            <Circle cx="12" cy="12" r="2.6" fill="#FFFFFF" />
          </Svg>
        );
      case "hulu":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M7 5v14h3.2v-5.1c0-1.2.8-1.9 1.9-1.9s1.8.7 1.8 1.9V19H17v-5.7c0-2.6-1.6-4.2-4-4.2-1.2 0-2.2.4-2.8 1.1V5H7z"
              fill="#1CE783"
            />
          </Svg>
        );
      case "crunchyroll":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="8" fill="#FFFFFF" />
            <Circle cx="13.5" cy="12.5" r="5.6" fill="#F47521" />
            <Circle cx="15" cy="11.5" r="2.2" fill="#FFFFFF" />
          </Svg>
        );
      case "twitch":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M5 3L3 6.5V19h4v2.5L10.5 19H14l6-6V3H5zm13 9l-3 3h-4.5L8 17.5V15H5.5V5H18v7z" fill="#FFFFFF" />
            <Rect x="10.2" y="8" width="1.8" height="4.2" fill="#FFFFFF" />
            <Rect x="14.2" y="8" width="1.8" height="4.2" fill="#FFFFFF" />
          </Svg>
        );
      case "discord":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M19.3 6.1A14.5 14.5 0 0 0 15.6 5l-.2.4a13 13 0 0 1 3.4 1.3 13.7 13.7 0 0 0-13.6 0A13 13 0 0 1 8.6 5.4L8.4 5a14.5 14.5 0 0 0-3.7 1.1C2.4 9.5 1.8 12.9 2.1 16.2a14.7 14.7 0 0 0 4.5 2.3l.9-1.4a9.2 9.2 0 0 1-1.5-.7l.4-.3a10.4 10.4 0 0 0 11.2 0l.4.3c-.5.3-1 .5-1.5.7l.9 1.4a14.7 14.7 0 0 0 4.5-2.3c.4-3.8-.6-7.1-2.6-10.1zM8.9 14.2c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8zm6.2 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8z"
              fill="#FFFFFF"
            />
          </Svg>
        );
      case "playstation":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M10 4v14.2l2.8.9V7.5c0-.6.3-.9.8-.7.6.2.8.7.8 1.4v4.7c1.8.8 3.2.2 3.2-2.2 0-2.5-1.2-3.9-4.2-4.9L10 4z" fill="#FFFFFF" />
            <Path d="M4.2 15.8c-1.1.4-1.3 1.1-.4 1.6 1 .5 2.6.6 4.1.2l1.1-.4v-2l-4.8.6zM15.4 15.1l-1.5.5v2l3.8-1.2c1.4-.4 1.7-1.2.7-1.6-.8-.4-2-.4-3 .3z" fill="#93C5FD" />
          </Svg>
        );
      case "xbox":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="8.5" stroke="#FFFFFF" strokeWidth="1.8" fill="none" />
            <Path d="M6.8 7.5C9.5 9.2 11.4 12 12 14.5c.6-2.5 2.5-5.3 5.2-7" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" fill="none" />
            <Path d="M7 16.8c2-2.6 4-4.2 5-4.8 1 .6 3 2.2 5 4.8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" fill="none" />
          </Svg>
        );
      case "audible":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M4 13.5l8 5.2 8-5.2" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M7.5 10.6a6.2 6.2 0 0 1 9 0" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" fill="none" />
            <Path d="M10.2 12.6a2.6 2.6 0 0 1 3.6 0" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" fill="none" />
          </Svg>
        );
      case "chatgpt":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="7.4" stroke="#FFFFFF" strokeWidth="2.1" fill="none" />
            <Circle cx="12" cy="12" r="2.8" fill="#FFFFFF" />
          </Svg>
        );
      case "claude":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <Circle cx="12" cy="12" r="2.5" fill="#D97757" />
          </Svg>
        );
      case "perplexity":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M12 3v18M6.5 6.5L12 11l5.5-4.5M6.5 6.5V13L12 17l5.5-4V6.5M5 12h14"
              stroke="#20B8CD"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        );
      case "cursor":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="#FFFFFF" />
            <Polygon points="12,3 20,7.5 12,12 4,7.5" fill="#D4D4D8" />
            <Polygon points="12,12 20,7.5 20,16.5 12,21" fill="#71717A" />
          </Svg>
        );
      case "midjourney":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M4 17h16M7 15c2-4 2-7 1-9 3.5 1.5 5 5 5 9M12.5 15c1.8-2.5 2-5.5 1-7.5 2.6 1 4 4 4.2 7.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        );
      case "linear":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="8.2" stroke="#FFFFFF" strokeWidth="1.9" fill="none" />
            <Path d="M6.2 15.8l9.6-9.6M8 18.2l10.2-10.2" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
          </Svg>
        );
      case "slack":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Rect x="4" y="10" width="7" height="3" rx="1.5" fill="#36C5F0" />
            <Rect x="10" y="4" width="3" height="7" rx="1.5" fill="#2EB67D" />
            <Rect x="13" y="11" width="7" height="3" rx="1.5" fill="#ECB22E" />
            <Rect x="11" y="13" width="3" height="7" rx="1.5" fill="#E01E5A" />
          </Svg>
        );
      case "adobe":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M14.2 4H20v16L14.2 4zM9.8 4H4v16L9.8 4zM12 10.2L15.8 20h-2.5l-1.2-3.2h-2.4L12 10.2z" fill="#FFFFFF" />
          </Svg>
        );
      case "canva":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M16.6 8.2a6 6 0 1 0 0 7.6" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </Svg>
        );
      case "obsidian":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Polygon points="13,3 19,8.5 16.5,19 10,21 5.5,13 8.5,5.5" fill="#C4B5FD" />
            <Polygon points="13,3 16.5,19 10,21 8.5,5.5" fill="#FFFFFF" opacity={0.85} />
          </Svg>
        );
      case "raycast":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M6.5 17.5L17.5 6.5M10 19l9-9M5 14l9-9" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
          </Svg>
        );
      case "1password":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="2.2" fill="none" />
            <Rect x="10.4" y="6.8" width="3.2" height="10.4" rx="1.6" fill="#FFFFFF" />
          </Svg>
        );
      case "zoom":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Rect x="3.5" y="7.5" width="12" height="9" rx="2.5" fill="#FFFFFF" />
            <Polygon points="16.5,10 21,7.4 21,16.6 16.5,14" fill="#FFFFFF" />
          </Svg>
        );
      case "loom":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
            <Circle cx="12" cy="12" r="3.2" fill="#FFFFFF" />
          </Svg>
        );
      case "microsoft-365":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M14.5 3.5L5 7v10l3.8-1.4V9.2l5.7-1.6v9.8L5 17l9.5 3.5 4.5-1.5V5l-4.5-1.5z" fill="#FFFFFF" />
          </Svg>
        );
      case "github":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path
              d="M12 2.6a9.4 9.4 0 0 0-3 18.3c.5.1.7-.2.7-.5v-1.7c-2.6.6-3.2-1.2-3.2-1.2-.4-1.1-1-1.4-1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1 2.8.8.1-.6.3-1 .6-1.3-2.1-.2-4.3-1-4.3-4.6 0-1 .4-1.8 1-2.5-.1-.2-.4-1.2.1-2.5 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.3.2 2.3.1 2.5.6.7 1 1.5 1 2.5 0 3.6-2.2 4.4-4.3 4.6.3.3.6.9.6 1.8v2.6c0 .3.2.6.7.5A9.4 9.4 0 0 0 12 2.6z"
              fill="#FFFFFF"
            />
          </Svg>
        );
      case "vercel":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M12 4L21 19H3L12 4z" fill="#FFFFFF" />
          </Svg>
        );
      case "cloudflare":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M6.8 16.5h11a3.2 3.2 0 0 0 .4-6.4 4.8 4.8 0 0 0-9.1-1.1A3.6 3.6 0 0 0 6.8 16.5z" fill="#FFFFFF" />
          </Svg>
        );
      case "supabase":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Polygon points="13.5,3 5,13.5 11.8,13.5 10.5,21 19,10.5 12.2,10.5" fill="#3ECF8E" />
          </Svg>
        );
      case "netlify":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Polygon points="12,3 21,12 12,21 3,12" stroke="#0E1E25" strokeWidth="2.1" fill="none" />
            <Path d="M8 12h8M12 8v8" stroke="#0E1E25" strokeWidth="2" strokeLinecap="round" />
          </Svg>
        );
      case "aws":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M4.5 14.5c4.5 3.2 10.5 3.2 15-.2" stroke="#FF9900" strokeWidth="2.3" strokeLinecap="round" fill="none" />
            <Path d="M16.8 13.5l3 .3-.5 3" stroke="#FF9900" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M7.5 10l2-4.5 2 4.5M13.5 10l1.5-4 1.5 4" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        );
      case "digitalocean":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M12 4.5a7.5 7.5 0 1 1-7.5 7.5" stroke="#FFFFFF" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            <Rect x="7.8" y="15.4" width="2.8" height="2.8" fill="#FFFFFF" />
            <Rect x="5.2" y="13.2" width="2.2" height="2.2" fill="#FFFFFF" />
          </Svg>
        );
      case "domain":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="8" stroke="#FFFFFF" strokeWidth="1.9" fill="none" />
            <Ellipse cx="12" cy="12" rx="3.4" ry="8" stroke="#FFFFFF" strokeWidth="1.7" fill="none" />
            <Path d="M4.4 9.2h15.2M4.4 14.8h15.2" stroke="#FFFFFF" strokeWidth="1.6" />
          </Svg>
        );
      case "duolingo":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="8.8" cy="10.8" r="2.8" fill="#FFFFFF" />
            <Circle cx="15.2" cy="10.8" r="2.8" fill="#FFFFFF" />
            <Circle cx="9.2" cy="10.8" r="1.3" fill="#18181B" />
            <Circle cx="14.8" cy="10.8" r="1.3" fill="#18181B" />
            <Polygon points="12,13 14.2,15.8 9.8,15.8" fill="#FFC800" />
          </Svg>
        );
      case "strava":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Polygon points="10.5,3.5 16,14.2 12.6,14.2 10.5,10.2 8.4,14.2 5,14.2" fill="#FFFFFF" />
            <Polygon points="15.2,20.5 18.8,13.5 16.4,13.5 15.2,16 14,13.5 11.6,13.5" fill="#FDBA74" />
          </Svg>
        );
      case "headspace":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Circle cx="12" cy="12" r="7.2" fill="#FFD28E" />
          </Svg>
        );
      case "gym":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M4.5 9v6M7.2 7v10M16.8 7v10M19.5 9v6M7.2 12h9.6" stroke="#34D399" strokeWidth="2.3" strokeLinecap="round" />
          </Svg>
        );
      case "medium":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Ellipse cx="7.2" cy="12" rx="4.2" ry="4.5" fill="#FFFFFF" />
            <Ellipse cx="14.5" cy="12" rx="2.2" ry="4.2" fill="#FFFFFF" />
            <Ellipse cx="19" cy="12" rx="1" ry="3.8" fill="#FFFFFF" />
          </Svg>
        );
      case "substack":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Rect x="5.5" y="4" width="13" height="2.4" fill="#FFFFFF" />
            <Rect x="5.5" y="8" width="13" height="2.4" fill="#FFFFFF" />
            <Polygon points="5.5,12 18.5,12 18.5,20 12,16.4 5.5,20" fill="#FFFFFF" />
          </Svg>
        );
      case "uber-one":
        return (
          <Svg width={inner} height={inner} viewBox="0 0 24 24">
            <Path d="M7.5 6.5v6.5a4.5 4.5 0 0 0 9 0V6.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </Svg>
        );
      default: {
        const initials = name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? "")
          .join("") || "?";
        return (
          <Text
            style={{
              color: isLight ? "#18181B" : preset?.fg ?? "#FFFFFF",
              fontSize: Math.max(10, Math.round(size * 0.42)),
              fontWeight: "700",
              letterSpacing: -0.4,
            }}
            numberOfLines={1}
          >
            {initials}
          </Text>
        );
      }
    }
  };

  return (
    <View
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: resolvedBg,
          borderWidth: borderWidth > 0 ? borderWidth : isLight && !withShadow ? 1 : 0,
          borderColor: borderWidth > 0 ? borderColor : "#E4E4E7",
        },
        withShadow ? SHADOWS.icon : null,
      ]}
    >
      {renderMark()}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
