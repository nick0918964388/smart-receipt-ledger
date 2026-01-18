import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  RefreshControl,
  useColorScheme,
} from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Colors } from '@/src/constants/Colors';
import { SCurveChart } from '@/src/components/SCurveChart';
import { ReceiptCard } from '@/src/components/ReceiptCard';
import { StatCard } from '@/src/components/StatCard';
import { useDatabase } from '@/src/contexts/DatabaseContext';
import { Receipt } from '@/src/types/receipt';
import { analyticsService } from '@/src/services/analytics';

export default function DashboardScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { databaseService, isReady } = useDatabase();

  const [refreshing, setRefreshing] = useState(false);
  const [monthTotal, setMonthTotal] = useState(0);
  const [monthBudget, setMonthBudget] = useState(0);
  const [recentReceipts, setRecentReceipts] = useState<Receipt[]>([]);
  const [chartData, setChartData] = useState<{
    planned: number[];
    actual: number[];
    labels: string[];
  }>({ planned: [], actual: [], labels: [] });

  const loadData = useCallback(async () => {
    if (!isReady || !databaseService) return;

    try {
      // Load recent receipts
      const receipts = await databaseService.getRecentReceipts(5);
      setRecentReceipts(receipts);

      // Load monthly stats
      const now = new Date();
      const stats = await databaseService.getMonthlyStats(
        now.getFullYear(),
        now.getMonth() + 1
      );
      setMonthTotal(stats.total);

      // Load budget
      const budget = await databaseService.getBudget();
      setMonthBudget(budget?.monthlyBudget ?? 0);

      // Calculate S-Curve data
      const sCurveData = analyticsService.calculateSCurveData(
        receipts,
        budget?.monthlyBudget ?? 0,
        now.getFullYear(),
        now.getMonth() + 1
      );
      setChartData(sCurveData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    }
  }, [isReady, databaseService]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const budgetPercentage = monthBudget > 0
    ? Math.round((monthTotal / monthBudget) * 100)
    : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.content}>
        {/* Stats Section */}
        <View style={styles.statsRow}>
          <StatCard
            title="本月支出"
            value={`$${monthTotal.toLocaleString()}`}
            subtitle={monthBudget > 0 ? `預算: $${monthBudget.toLocaleString()}` : '未設定預算'}
            color={colors.tint}
          />
          <StatCard
            title="預算使用"
            value={monthBudget > 0 ? `${budgetPercentage}%` : '--'}
            subtitle={budgetPercentage > 100 ? '已超支!' : '本月進度'}
            color={budgetPercentage > 100 ? '#FF6B6B' : colors.tint}
          />
        </View>

        {/* S-Curve Chart */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            消費趨勢 S-Curve
          </Text>
          {chartData.actual.length > 0 ? (
            <SCurveChart
              plannedData={chartData.planned}
              actualData={chartData.actual}
              labels={chartData.labels}
              width={350}
              height={220}
            />
          ) : (
            <View style={styles.emptyChart}>
              <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
                本月尚無消費記錄
              </Text>
            </View>
          )}
        </View>

        {/* Recent Receipts */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            最近掃描
          </Text>
          {recentReceipts.length > 0 ? (
            recentReceipts.map((receipt) => (
              <ReceiptCard key={receipt.id} receipt={receipt} />
            ))
          ) : (
            <View style={[styles.emptyState, { backgroundColor: colors.card }]}>
              <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
                尚無掃描記錄
              </Text>
              <Text style={[styles.emptyHint, { color: colors.tabIconDefault }]}>
                點擊下方「掃描」開始記錄發票
              </Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 100,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  emptyChart: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    marginBottom: 8,
  },
  emptyHint: {
    fontSize: 14,
  },
});
