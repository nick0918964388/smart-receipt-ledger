/**
 * S-Curve Chart Component
 * Displays budget progress using S-Curve visualization
 */

import React from 'react';
import { View, Dimensions, StyleSheet, useColorScheme } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Colors } from '@/src/constants/Colors';

interface SCurveChartProps {
  plannedData: number[];
  actualData: number[];
  labels: string[];
  width?: number;
  height?: number;
}

export function SCurveChart({
  plannedData,
  actualData,
  labels,
  width = Dimensions.get('window').width - 64,
  height = 220,
}: SCurveChartProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Prepare data for the chart
  const chartData = {
    labels: labels.filter((_, i) => i % Math.ceil(labels.length / 7) === 0),
    datasets: [
      {
        data: plannedData.length > 0 ? plannedData : [0],
        color: (opacity = 1) => `rgba(150, 150, 150, ${opacity})`,
        strokeWidth: 2,
        withDots: false,
      },
      {
        data: actualData.length > 0 ? actualData : [0],
        color: (opacity = 1) => `rgba(10, 126, 164, ${opacity})`,
        strokeWidth: 3,
        withDots: true,
      },
    ],
    legend: ['計畫', '實際'],
  };

  const chartConfig = {
    backgroundColor: colors.card,
    backgroundGradientFrom: colors.card,
    backgroundGradientTo: colors.card,
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(10, 126, 164, ${opacity})`,
    labelColor: (opacity = 1) =>
      colorScheme === 'dark'
        ? `rgba(236, 237, 238, ${opacity})`
        : `rgba(17, 24, 28, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '4',
      strokeWidth: '2',
      stroke: colors.tint,
    },
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: colorScheme === 'dark' ? '#2E3235' : '#E8E8E8',
      strokeWidth: 1,
    },
  };

  return (
    <View style={styles.container}>
      <LineChart
        data={chartData}
        width={width}
        height={height}
        chartConfig={chartConfig}
        bezier
        style={styles.chart}
        withInnerLines
        withOuterLines={false}
        withShadow={false}
        fromZero
        yAxisSuffix=""
        yAxisInterval={1}
        formatYLabel={(value) => {
          const num = parseFloat(value);
          if (num >= 1000) {
            return `${(num / 1000).toFixed(0)}k`;
          }
          return value;
        }}
      />
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#969696' }]} />
          <View style={[styles.legendLine, { backgroundColor: '#969696' }]} />
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: colors.tint }]} />
          <View style={[styles.legendLine, { backgroundColor: colors.tint }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    marginTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendColor: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLine: {
    width: 16,
    height: 2,
    borderRadius: 1,
  },
});
