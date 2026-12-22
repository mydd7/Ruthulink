// v3 bespoke SVG illustrations (react-native-svg). Replaces emoji product
// visuals: fertiliser bag / organic sack / seed packet / spray bottle /
// sprayer in pastel field scenes, empty-state art, animated route + charts,
// order-placed success moment. Modest node counts, no images — 3G friendly.
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { useLangStore } from '@rythulink/i18n';
import { productBagLayout } from './product-bag-layout';
import { tokens } from './tokens-only';

const fontFor = (lang: string, weight: 'regular' | 'semibold' | 'bold' | 'extrabold') =>
  lang === 'te' ? tokens.fonts.telugu[weight] : tokens.fonts.latin[weight];

/** Harvest field rows + sun, used as a hero motif strip. */
export function FieldMotif({ color = 'rgba(255,255,255,0.35)', height = 34 }: {
  color?: string; height?: number;
}) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 360 40" preserveAspectRatio="none" accessibilityElementsHidden>
      {[0, 1, 2, 3].map((i) => (
        <Path
          key={i}
          d={`M-10 ${26 + i * 5} Q 90 ${14 + i * 5} 180 ${24 + i * 5} T 370 ${22 + i * 5}`}
          stroke={color} strokeWidth="2.4" fill="none" strokeLinecap="round"
        />
      ))}
      {[40, 110, 190, 260].map((x) => (
        <G key={x} stroke={color} strokeWidth="2.2" strokeLinecap="round">
          <Line x1={x} y1="30" x2={x} y2="18" />
          <Path d={`M${x} 22 q-7-6-11-5 q2 7 11 5`} fill={color} stroke="none" />
          <Path d={`M${x} 20 q7-6 11-5 q-2 7-11 5`} fill={color} stroke="none" />
        </G>
      ))}
    </Svg>
  );
}

const BAG_STRIPES = ['#17A34A', '#F06414', '#0A9B84', '#FFB020', '#7C5CD6', '#E0527A'];

/** Bespoke product illustration per category, on a pastel field scene. */
export function ProductArt({ category, seed = 0, size = 92 }: {
  category: string; seed?: number; size?: number;
}) {
  const stripe = BAG_STRIPES[Math.abs(seed) % BAG_STRIPES.length]!;
  const scene = (
    <>
      <Circle cx="98" cy="18" r="10" fill="#FFD166" />
      <Ellipse cx="60" cy="92" rx="46" ry="7" fill="rgba(26,46,31,0.10)" />
      <Path d="M4 88 Q 34 80 60 87 T 116 86" stroke="rgba(26,46,31,0.16)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <Path d="M10 94 Q 40 87 66 93 T 112 92" stroke="rgba(26,46,31,0.10)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  );
  let body: React.ReactNode;
  if (category === 'seed') {
    body = (
      <G>
        <Rect x="36" y="16" width="48" height="68" rx="7" fill="#FFF7E6" stroke="#E2CFA9" strokeWidth="2" transform="rotate(-4 60 50)" />
        <Rect x="36" y="16" width="48" height="16" rx="7" fill={stripe} transform="rotate(-4 60 50)" />
        <Line x1="60" y1="70" x2="60" y2="50" stroke="#0E7A38" strokeWidth="3.4" strokeLinecap="round" />
        <Path d="M60 56 q-13-3-16-15 q13 0 16 15" fill="#17A34A" />
        <Path d="M60 52 q13-3 16-15 q-13 0-16 15" fill="#3DBB6B" />
        <Circle cx="50" cy="76" r="2.6" fill="#C98B3D" /><Circle cx="60" cy="78" r="2.6" fill="#C98B3D" />
        <Circle cx="70" cy="76" r="2.6" fill="#C98B3D" />
      </G>
    );
  } else if (category === 'pesticide') {
    body = (
      <G>
        <Rect x="50" y="12" width="20" height="12" rx="3" fill="#334155" />
        <Path d="M46 24 h28 l4 14 v42 a8 8 0 0 1-8 8 h-20 a8 8 0 0 1-8-8 v-42 z" fill="#E8F4FF" stroke="#B9D6F2" strokeWidth="2" />
        <Rect x="42" y="46" width="36" height="28" rx="4" fill={stripe} />
        <Path d="M60 68 v-12 M60 60 q-8-2-10-10 q8 0 10 10 M60 58 q8-2 10-10 q-8 0-10 10" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <Circle cx="88" cy="22" r="2.4" fill="#7FB8E8" /><Circle cx="96" cy="30" r="2" fill="#7FB8E8" />
        <Circle cx="90" cy="38" r="1.7" fill="#7FB8E8" />
      </G>
    );
  } else if (category === 'tools') {
    body = (
      <G>
        <Rect x="34" y="34" width="42" height="52" rx="12" fill={stripe} />
        <Rect x="34" y="34" width="42" height="14" rx="7" fill="rgba(0,0,0,0.16)" />
        <Rect x="46" y="24" width="18" height="12" rx="4" fill="#334155" />
        <Path d="M76 44 q22-16 26-30" stroke="#334155" strokeWidth="4" fill="none" strokeLinecap="round" />
        <Path d="M102 14 l-8 2 M102 14 l-3 8 M102 14 l4 7" stroke="#7FB8E8" strokeWidth="3" strokeLinecap="round" />
        <Rect x="44" y="56" width="22" height="18" rx="4" fill="rgba(255,255,255,0.9)" />
        <Path d="M55 70 v-8 M55 65 q-6-1-7-7 q6 0 7 7 M55 64 q6-1 7-7 q-6 0-7 7" stroke="#0E7A38" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </G>
    );
  } else {
    // fertiliser / organic sack with folded top, label stripe and granules
    body = (
      <G>
        <Path d="M38 22 h44 l6 58 a8 8 0 0 1-8 9 h-40 a8 8 0 0 1-8-9 z" fill="#FFFDF6" stroke="#E2CFA9" strokeWidth="2" />
        <Path d="M38 22 h44 l1.6 12 h-47.2 z" fill={stripe} />
        <Rect x="40" y="44" width="40" height="26" rx="5" fill={stripe} opacity="0.16" />
        {category === 'organic' ? (
          <G>
            <Line x1="60" y1="66" x2="60" y2="50" stroke="#0E7A38" strokeWidth="3.2" strokeLinecap="round" />
            <Path d="M60 56 q-12-3-14-14 q12 0 14 14" fill="#17A34A" />
            <Path d="M60 52 q12-3 14-14 q-12 0-14 14" fill="#3DBB6B" />
          </G>
        ) : (
          <G fill={stripe}>
            <Circle cx="50" cy="54" r="3.4" /><Circle cx="60" cy="50" r="3.4" /><Circle cx="70" cy="54" r="3.4" />
            <Circle cx="55" cy="62" r="3.4" /><Circle cx="65" cy="62" r="3.4" />
          </G>
        )}
        <Line x1="46" y1="78" x2="74" y2="78" stroke="#D8CBB2" strokeWidth="3" strokeLinecap="round" />
      </G>
    );
  }
  return (
    <Svg width={size} height={size * 0.84} viewBox="0 0 120 100" accessibilityElementsHidden>
      {scene}
      {body}
    </Svg>
  );
}

const BRAND_BANDS = ['#0B5D2E', '#B34A00', '#0B4F6C', '#6D28D9', '#9D174D', '#854D0E', '#155E75'];

/**
 * Bag-style product visual drawn in-app (no copyrighted bag photos/logos):
 * brand colour band + brand name, grade big, pack size — reads like the
 * fertiliser bag on a shop shelf. Colour is stable per brand.
 */
export function ProductBag({ brand, grade, weightKg, size = 104 }: {
  brand?: string; grade?: string; weightKg?: number; size?: number;
}) {
  const label = (brand || 'Fertiliser').trim();
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  const band = BRAND_BANDS[hash % BRAND_BANDS.length]!;
  // Thumbnail sizes (shop stock 48, buy-again 64): brand + grade + weight
  // text in a ~44-59dp bag is illegible and duplicates the row title beside
  // it. Compact keeps the brand colour band and one legible grade label.
  // Card/detail sizes reserve a fixed two-line brand band and grade box and
  // dynamically size both texts (#520): FACTAMFOS / 20:20:0:13 must stay
  // whole on one line each, never wrap mid-token or overlap the band.
  const layout = productBagLayout({ brand: label, grade, weightKg, size });
  const { compact } = layout;
  return (
    <View
      accessibilityElementsHidden
      style={{
        width: layout.width, height: layout.height, borderRadius: 10, overflow: 'hidden',
        backgroundColor: '#FFFDF4', borderWidth: 1.5, borderColor: '#E4D9BE',
      }}
    >
      <View style={{
        backgroundColor: band, height: layout.bandHeight,
        paddingHorizontal: 5, justifyContent: 'center',
      }}>
        {compact ? null : (
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            allowFontScaling={false}
            style={{
              color: '#fff', fontFamily: tokens.fonts.latin.extrabold, textAlign: 'center',
              fontSize: layout.brandFontSize, lineHeight: layout.brandLineHeight,
            }}
          >{label}</Text>
        )}
      </View>
      <View style={{
        height: layout.bodyHeight, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: compact ? 1 : 4, gap: 2,
      }}>
        <View style={{ height: layout.gradeBoxHeight, justifyContent: 'center' }}>
          <Text
            numberOfLines={compact ? 1 : 2}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            allowFontScaling={false}
            style={{
              color: '#1A2E1F', fontFamily: tokens.fonts.latin.extrabold, textAlign: 'center',
              fontSize: layout.gradeFontSize, lineHeight: layout.gradeLineHeight,
            }}
          >{(grade || '').trim()}</Text>
        </View>
        <View style={{ width: '70%', height: 3, borderRadius: 2, backgroundColor: band, opacity: 0.35 }} />
        {layout.showWeight ? (
          <Text
            allowFontScaling={false}
            style={{
              color: '#5B6B5E', fontFamily: tokens.fonts.latin.bold, textAlign: 'center',
              fontSize: layout.weightFontSize, lineHeight: layout.weightLineHeight,
            }}
          >
            {weightKg} kg
          </Text>
        ) : null}
      </View>
      <View style={{
        borderTopWidth: 1.5, borderTopColor: '#E4D9BE', borderStyle: 'dashed',
        height: layout.footerHeight,
      }} />
    </View>
  );
}

/** Friendly empty-state illustration (basket + sprout / magnifier / truck). */
export function EmptyArt({ kind = 'basket', size = 104 }: { kind?: string; size?: number }) {
  return (
    <Svg width={size} height={size * 0.84} viewBox="0 0 120 100" accessibilityElementsHidden>
      <Circle cx="96" cy="16" r="9" fill="#FFD166" />
      <Ellipse cx="60" cy="90" rx="44" ry="6" fill="rgba(26,46,31,0.10)" />
      {kind === 'search' ? (
        <G>
          <Circle cx="54" cy="44" r="26" fill="#EAF6FF" stroke="#0B4F6C" strokeWidth="5" />
          <Line x1="74" y1="64" x2="94" y2="84" stroke="#0B4F6C" strokeWidth="8" strokeLinecap="round" />
          <Line x1="54" y1="58" x2="54" y2="44" stroke="#0E7A38" strokeWidth="3.4" strokeLinecap="round" />
          <Path d="M54 50 q-11-3-13-13 q11 0 13 13" fill="#17A34A" />
          <Path d="M54 47 q11-3 13-13 q-11 0-13 13" fill="#3DBB6B" />
        </G>
      ) : kind === 'truck' ? (
        <G>
          <Rect x="18" y="36" width="52" height="34" rx="6" fill="#F06414" />
          <Path d="M70 46 h18 l12 14 v10 h-30 z" fill="#C94F0C" />
          <Rect x="76" y="50" width="12" height="10" rx="2" fill="#DDEFFB" />
          <Circle cx="36" cy="74" r="9" fill="#334155" /><Circle cx="36" cy="74" r="3.6" fill="#fff" />
          <Circle cx="84" cy="74" r="9" fill="#334155" /><Circle cx="84" cy="74" r="3.6" fill="#fff" />
          <Path d="M44 58 v-10 M44 52 q-8-2-10-10 q8 0 10 10 M44 50 q8-2 10-10 q-8 0-10 10" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </G>
      ) : (
        <G>
          <Path d="M28 48 h64 l-7 38 a7 7 0 0 1-7 6 h-36 a7 7 0 0 1-7-6 z" fill="#F2B25C" />
          <Path d="M28 48 h64 l-2.4 13 h-59.2 z" fill="#D98E32" />
          <Path d="M44 48 q16-26 32 0" stroke="#B97A24" strokeWidth="5" fill="none" strokeLinecap="round" />
          <Line x1="60" y1="46" x2="60" y2="30" stroke="#0E7A38" strokeWidth="3.4" strokeLinecap="round" />
          <Path d="M60 38 q-13-3-15-15 q13 0 15 15" fill="#17A34A" />
          <Path d="M60 34 q13-3 15-15 q-13 0-15 15" fill="#3DBB6B" />
        </G>
      )}
    </Svg>
  );
}

/**
 * Shop -> village route: dashed path, driver dot resting at the real
 * progress (#317). The dot only moves when progress itself changes (order
 * state advanced) — it never loops ahead implying movement that may not
 * be happening, e.g. before a driver has accepted.
 */
export function RouteArt({ shopLabel, villageLabel, progress = 0.35, accent }: {
  shopLabel: string; villageLabel: string; progress?: number; accent: string;
}) {
  const lang = useLangStore((s) => s.lang);
  const reduced = useReducedMotion();
  const t = useSharedValue(progress);
  useEffect(() => {
    if (reduced) { t.value = progress; return; }
    t.value = withTiming(progress, { duration: 600, easing: Easing.out(Easing.quad) });
  }, [progress, reduced, t]);
  // Approximate the cubic path with two-segment interpolation for the dot.
  const dot = useAnimatedStyle(() => {
    const x = interpolate(t.value, [0, 0.5, 1], [26, 150, 274]);
    const y = interpolate(t.value, [0, 0.5, 1], [58, 6, 58]);
    return { transform: [{ translateX: x }, { translateY: y }] };
  });
  return (
    <View>
      <View style={styles.routeWrap}>
        <Svg width="100%" height="86" viewBox="0 0 300 86" preserveAspectRatio="none" accessibilityElementsHidden>
          <Path d="M14 66 Q 90 6 150 34 T 286 66" stroke={tokens.borderStrong} strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="2 9" />
          <Path d="M14 66 Q 90 6 150 34 T 286 66" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="2 9" opacity="0.55" />
          <Circle cx="14" cy="66" r="9" fill={accent} />
          <Circle cx="14" cy="66" r="3.6" fill="#fff" />
          <Path d="M286 50 c8 0 13 5 13 12 c0 9-13 20-13 20 s-13-11-13-20 c0-7 5-12 13-12z" fill={tokens.coral} />
          <Circle cx="286" cy="62" r="4.6" fill="#fff" />
        </Svg>
        <Animated.View style={[styles.routeDot, { backgroundColor: tokens.amber, borderColor: accent }, dot]} />
      </View>
      <View style={styles.routeLabels}>
        <Text style={[styles.routeLabel, { fontFamily: fontFor(lang, 'bold') }]} numberOfLines={2}>{shopLabel}</Text>
        <Text style={[styles.routeLabel, { fontFamily: fontFor(lang, 'bold'), textAlign: 'right' }]} numberOfLines={2}>{villageLabel}</Text>
      </View>
    </View>
  );
}

function Bar({ value, max, label, display, color, index }: {
  value: number; max: number; label: string; display: string; color: string; index: number;
}) {
  const lang = useLangStore((s) => s.lang);
  const reduced = useReducedMotion();
  const h = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    h.value = reduced ? 1 : withDelay(index * 70, withSpring(1, tokens.motion.springSoft));
  }, [reduced, index, h]);
  const barStyle = useAnimatedStyle(() => ({
    height: Math.max(6, (value / Math.max(1, max)) * 86 * h.value),
  }));
  const today = index === 6;
  return (
    <View style={styles.barCol} accessibilityLabel={`${label}: ${display}`}>
      <Text style={[styles.barValue, { fontFamily: fontFor(lang, 'extrabold'), color: today ? color : tokens.muted }]} numberOfLines={1}>
        {display}
      </Text>
      <View style={styles.barTrack}>
        <Animated.View style={[styles.barFill, { backgroundColor: today ? color : `${color}66` }, barStyle]} />
      </View>
      <Text style={[styles.barLabel, { fontFamily: fontFor(lang, today ? 'extrabold' : 'semibold') }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Animated 7-day bar chart with value + day labels (EN/TE via caller). */
export function BarChart({ data, color }: {
  data: { label: string; value: number; display: string }[]; color: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={styles.chart}>
      {data.map((d, i) => (
        <Bar key={`${d.label}-${i}`} {...d} max={max} color={color} index={i} />
      ))}
    </View>
  );
}

const CONFETTI = [
  { x: -64, c: '#FFB020', d: 0 }, { x: -38, c: '#17A34A', d: 90 }, { x: -14, c: '#FF6B35', d: 40 },
  { x: 14, c: '#0A9B84', d: 120 }, { x: 40, c: '#FFB020', d: 60 }, { x: 66, c: '#E0527A', d: 150 },
];

function ConfettiPiece({ x, c, d }: { x: number; c: string; d: number }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) p.value = withDelay(d, withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }));
  }, [reduced, d, p]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.15, 0.85, 1], [0, 1, 1, 0.25]),
    transform: [
      { translateX: x * p.value },
      { translateY: interpolate(p.value, [0, 0.45, 1], [6, -52, 26]) },
      { rotate: `${interpolate(p.value, [0, 1], [0, x > 0 ? 260 : -260])}deg` },
    ],
  }));
  return <Animated.View style={[styles.confetti, { backgroundColor: c }, style]} />;
}

/** Order-placed success moment: spring check disc + confetti-lite. */
export function SuccessArt({ accent }: { accent: string }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 0.4);
  useEffect(() => {
    if (!reduced) scale.value = withSpring(1, { damping: 11, stiffness: 190, mass: 0.8 });
  }, [reduced, scale]);
  const disc = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <View style={styles.successWrap} accessibilityElementsHidden>
      {CONFETTI.map((p) => <ConfettiPiece key={p.x} {...p} />)}
      <Animated.View style={[styles.successDisc, { backgroundColor: accent }, disc]}>
        <Svg width="54" height="54" viewBox="0 0 54 54">
          <Path d="M14 28 l9 9 l17-19" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  routeWrap: { position: 'relative', height: 86 },
  routeDot: {
    position: 'absolute', left: -11, top: -2, width: 22, height: 22, borderRadius: 999,
    borderWidth: 3.5,
  },
  routeLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, marginTop: 2 },
  routeLabel: { flex: 1, fontSize: 14.5, lineHeight: 20, color: tokens.ink },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 4 },
  barCol: { flex: 1, alignItems: 'center', gap: 5, minWidth: 0 },
  barValue: { fontSize: 11.5, lineHeight: 15 },
  barTrack: { height: 86, justifyContent: 'flex-end', width: '100%', alignItems: 'center' },
  barFill: { width: '72%', maxWidth: 30, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  barLabel: { fontSize: 12.5, lineHeight: 17, color: tokens.muted },
  successWrap: { height: 128, alignItems: 'center', justifyContent: 'center' },
  successDisc: {
    width: 92, height: 92, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    ...tokens.shadowLg,
  },
  confetti: { position: 'absolute', width: 9, height: 14, borderRadius: 3, top: '42%' },
});
