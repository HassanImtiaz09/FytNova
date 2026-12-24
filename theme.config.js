/**
 * The colours Tailwind class names use (text-primary, bg-surface...).
 * Same roles as constants/ui-colors.ts; a test keeps the two in step.
 *
 * @type {const}
 */
const themeColors = {
  primary:    { light: '#A8380E', dark: '#FF6C32' }, // action
  background: { light: '#F0F5FB', dark: '#0B1426' }, // canvas
  surface:    { light: '#FFFFFF', dark: '#132238' },
  foreground: { light: '#0B1426', dark: '#F2F6FC' }, // text
  muted:      { light: '#465A75', dark: '#A9B8CE' }, // textSecondary
  border:     { light: '#C0CDDC', dark: '#40516B' }, // borderDecorative
  success:    { light: '#00674D', dark: '#55D6B0' },
  warning:    { light: '#80520A', dark: '#FFCF80' },
  error:      { light: '#A02738', dark: '#FF8D98' }, // danger
  tint:       { light: '#06657B', dark: '#13D7EB' }, // selected
  ice:        { light: '#06657B', dark: '#13D7EB' }, // selected
  mint:       { light: '#00674D', dark: '#55D6B0' }, // success
  rose:       { light: '#A8326B', dark: '#FF9EC7' },
};
module.exports = { themeColors };
