import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

/** Compact L-code patterns for a Stitch-style barcode graphic (not a scanner-ready encode). */
const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];

type Props = {
  value: string;
  height?: number;
};

export function BarcodeBars({ value, height = 72 }: Props) {
  const digits = value.replace(/\D/g, '');
  const modules: string[] = ['101'];
  for (let i = 0; i < digits.length; i += 1) {
    if (i === 6) modules.push('01010');
    modules.push(L[Number(digits[i])] ?? L[0]);
  }
  modules.push('101');
  const pattern = modules.join('');

  return (
    <View style={[styles.row, { height }]} accessibilityLabel={`Barcode ${digits}`}>
      {pattern.split('').map((bit, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            backgroundColor: bit === '1' ? colors.text : colors.surfaceLowest,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    width: '100%',
    overflow: 'hidden',
  },
});
