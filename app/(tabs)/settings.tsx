import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/src/constants/Colors';
import { useDatabase } from '@/src/contexts/DatabaseContext';
import { modelManager, ModelStatus } from '@/src/services/modelManager';
import { ocrService } from '@/src/services/ocr';

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { databaseService, isReady } = useDatabase();

  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [savedBudget, setSavedBudget] = useState(0);
  const [modelStatus, setModelStatus] = useState<ModelStatus>({
    isDownloaded: false,
    isDownloading: false,
    downloadProgress: 0,
    version: null,
    error: null,
    modelSize: 0,
    tokenizerDownloaded: false,
  });
  const [ocrApiKey, setOcrApiKey] = useState('');
  const [hasOcrApiKey, setHasOcrApiKey] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  useEffect(() => {
    loadSettings();
    checkModelStatus();
    checkOcrApiKey();
  }, [isReady]);

  const loadSettings = async () => {
    if (!isReady || !databaseService) return;

    try {
      const budget = await databaseService.getBudget();
      if (budget) {
        setSavedBudget(budget.monthlyBudget);
        setMonthlyBudget(budget.monthlyBudget.toString());
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const checkModelStatus = async () => {
    const status = await modelManager.getStatus();
    setModelStatus(status);
  };

  const checkOcrApiKey = async () => {
    const hasKey = await ocrService.isGoogleVisionAvailable();
    setHasOcrApiKey(hasKey);
    if (hasKey) {
      const key = await ocrService.getApiKey();
      if (key) {
        // Mask the key for display
        setOcrApiKey('*'.repeat(Math.max(0, key.length - 8)) + key.slice(-8));
      }
    }
  };

  const saveOcrApiKey = async () => {
    if (!ocrApiKey.trim()) {
      Alert.alert('錯誤', '請輸入 API 金鑰');
      return;
    }

    // Don't save if it's masked (hasn't been changed)
    if (ocrApiKey.includes('*')) {
      Alert.alert('提示', 'API 金鑰未變更');
      return;
    }

    try {
      await ocrService.setApiKey(ocrApiKey.trim());
      setHasOcrApiKey(true);
      // Mask the saved key
      setOcrApiKey('*'.repeat(Math.max(0, ocrApiKey.length - 8)) + ocrApiKey.slice(-8));
      setShowApiKey(false);
      Alert.alert('成功', 'OCR API 金鑰已儲存');
    } catch (error) {
      console.error('Failed to save OCR API key:', error);
      Alert.alert('錯誤', '儲存 API 金鑰失敗');
    }
  };

  const removeOcrApiKey = async () => {
    Alert.alert(
      '移除 API 金鑰',
      '確定要移除 Google Cloud Vision API 金鑰嗎？移除後將使用 Demo 模式。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '移除',
          style: 'destructive',
          onPress: async () => {
            try {
              await ocrService.removeApiKey();
              setHasOcrApiKey(false);
              setOcrApiKey('');
              Alert.alert('成功', 'API 金鑰已移除');
            } catch (error) {
              console.error('Failed to remove OCR API key:', error);
              Alert.alert('錯誤', '移除 API 金鑰失敗');
            }
          },
        },
      ]
    );
  };

  const saveBudget = async () => {
    if (!isReady || !databaseService) return;

    const budget = parseFloat(monthlyBudget);
    if (isNaN(budget) || budget < 0) {
      Alert.alert('錯誤', '請輸入有效的預算金額');
      return;
    }

    try {
      await databaseService.setBudget(budget);
      setSavedBudget(budget);
      Alert.alert('成功', '預算已儲存');
    } catch (error) {
      console.error('Failed to save budget:', error);
      Alert.alert('錯誤', '儲存預算失敗');
    }
  };

  const handleDownloadModel = async () => {
    try {
      setModelStatus((prev) => ({ ...prev, isDownloading: true }));

      await modelManager.downloadModel((progress) => {
        setModelStatus((prev) => ({
          ...prev,
          downloadProgress: progress.overall,
        }));
      });

      const status = await modelManager.getStatus();
      setModelStatus(status);
      Alert.alert('成功', 'AI 模型已下載完成');
    } catch (error) {
      console.error('Failed to download model:', error);
      setModelStatus((prev) => ({
        ...prev,
        isDownloading: false,
        error: '下載失敗',
      }));
      Alert.alert('錯誤', 'AI 模型下載失敗，請檢查網路連線後重試');
    }
  };

  const handleDeleteModel = async () => {
    Alert.alert(
      '刪除模型',
      '確定要刪除 AI 模型嗎？刪除後需要重新下載才能使用發票解析功能。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '刪除',
          style: 'destructive',
          onPress: async () => {
            try {
              await modelManager.deleteModel();
              const status = await modelManager.getStatus();
              setModelStatus(status);
              Alert.alert('成功', 'AI 模型已刪除');
            } catch (error) {
              console.error('Failed to delete model:', error);
              Alert.alert('錯誤', '刪除模型失敗');
            }
          },
        },
      ]
    );
  };

  const handleClearData = async () => {
    Alert.alert(
      '清除資料',
      '確定要清除所有發票記錄嗎？此操作無法復原。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '清除',
          style: 'destructive',
          onPress: async () => {
            if (!databaseService) return;
            try {
              await databaseService.clearAllData();
              Alert.alert('成功', '所有資料已清除');
            } catch (error) {
              console.error('Failed to clear data:', error);
              Alert.alert('錯誤', '清除資料失敗');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.content}>
        {/* Budget Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="wallet-outline" size={24} color={colors.tint} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              預算管理
            </Text>
          </View>

          <View style={styles.budgetRow}>
            <Text style={[styles.label, { color: colors.text }]}>
              每月預算
            </Text>
            <View style={styles.inputRow}>
              <Text style={[styles.currency, { color: colors.text }]}>$</Text>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, borderColor: colors.border },
                ]}
                value={monthlyBudget}
                onChangeText={setMonthlyBudget}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={colors.tabIconDefault}
              />
            </View>
          </View>

          {savedBudget > 0 && (
            <Text style={[styles.hint, { color: colors.tabIconDefault }]}>
              目前設定: ${savedBudget.toLocaleString()}
            </Text>
          )}

          <TouchableOpacity
            style={[styles.button, { backgroundColor: colors.tint }]}
            onPress={saveBudget}
          >
            <Text style={styles.buttonText}>儲存預算</Text>
          </TouchableOpacity>
        </View>

        {/* Model Management Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="hardware-chip-outline" size={24} color={colors.tint} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              AI 模型管理
            </Text>
          </View>

          <View style={styles.modelInfo}>
            <View style={styles.modelRow}>
              <Text style={[styles.label, { color: colors.text }]}>狀態</Text>
              <View style={styles.statusBadge}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: modelStatus.isDownloaded
                        ? '#4CAF50'
                        : '#FF9800',
                    },
                  ]}
                />
                <Text style={[styles.statusText, { color: colors.text }]}>
                  {modelStatus.isDownloaded ? '已下載' : '未下載'}
                </Text>
              </View>
            </View>

            {modelStatus.version && (
              <View style={styles.modelRow}>
                <Text style={[styles.label, { color: colors.text }]}>版本</Text>
                <Text style={[styles.value, { color: colors.tabIconDefault }]}>
                  {modelStatus.version}
                </Text>
              </View>
            )}

            <View style={styles.modelRow}>
              <Text style={[styles.label, { color: colors.text }]}>大小</Text>
              <Text style={[styles.value, { color: colors.tabIconDefault }]}>
                {modelManager.getRequiredSpaceReadable()}
              </Text>
            </View>
          </View>

          {modelStatus.isDownloading && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${modelStatus.downloadProgress}%`,
                      backgroundColor: colors.tint,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.progressText, { color: colors.tabIconDefault }]}>
                下載中... {Math.round(modelStatus.downloadProgress)}%
              </Text>
            </View>
          )}

          {!modelStatus.isDownloaded && !modelStatus.isDownloading && (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.tint }]}
              onPress={handleDownloadModel}
            >
              <Ionicons name="download-outline" size={20} color="#fff" />
              <Text style={styles.buttonText}>下載 AI 模型</Text>
            </TouchableOpacity>
          )}

          {modelStatus.isDownloaded && (
            <TouchableOpacity
              style={[styles.button, styles.dangerButton]}
              onPress={handleDeleteModel}
            >
              <Ionicons name="trash-outline" size={20} color="#fff" />
              <Text style={styles.buttonText}>刪除模型</Text>
            </TouchableOpacity>
          )}

          {modelStatus.error && (
            <Text style={styles.errorText}>{modelStatus.error}</Text>
          )}
        </View>

        {/* OCR API Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="scan-outline" size={24} color={colors.tint} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              OCR 文字辨識
            </Text>
          </View>

          <View style={styles.modelInfo}>
            <View style={styles.modelRow}>
              <Text style={[styles.label, { color: colors.text }]}>狀態</Text>
              <View style={styles.statusBadge}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: hasOcrApiKey ? '#4CAF50' : '#FF9800',
                    },
                  ]}
                />
                <Text style={[styles.statusText, { color: colors.text }]}>
                  {hasOcrApiKey ? '已設定' : 'Demo 模式'}
                </Text>
              </View>
            </View>
          </View>

          <Text style={[styles.apiDescription, { color: colors.tabIconDefault }]}>
            設定 Google Cloud Vision API 金鑰以啟用真正的 OCR 辨識功能，支援日文、中文、英文等多國語言發票。
          </Text>

          <View style={styles.apiKeyInputContainer}>
            <TextInput
              style={[
                styles.apiKeyInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
              value={ocrApiKey}
              onChangeText={setOcrApiKey}
              placeholder="輸入 Google Cloud Vision API 金鑰"
              placeholderTextColor={colors.tabIconDefault}
              secureTextEntry={!showApiKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowApiKey(!showApiKey)}
            >
              <Ionicons
                name={showApiKey ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.tabIconDefault}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.button, { backgroundColor: colors.tint }]}
            onPress={saveOcrApiKey}
          >
            <Ionicons name="save-outline" size={20} color="#fff" />
            <Text style={styles.buttonText}>儲存 API 金鑰</Text>
          </TouchableOpacity>

          {hasOcrApiKey && (
            <TouchableOpacity
              style={[styles.button, styles.dangerButton]}
              onPress={removeOcrApiKey}
            >
              <Ionicons name="trash-outline" size={20} color="#fff" />
              <Text style={styles.buttonText}>移除 API 金鑰</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => Alert.alert(
              '如何取得 API 金鑰',
              '1. 前往 Google Cloud Console\n2. 建立或選擇專案\n3. 啟用 Cloud Vision API\n4. 建立 API 金鑰\n5. 複製金鑰並貼到此處\n\n注意：Cloud Vision API 有免費額度，每月前 1000 次請求免費。'
            )}
          >
            <Ionicons name="help-circle-outline" size={16} color={colors.tint} />
            <Text style={[styles.linkText, { color: colors.tint }]}>
              如何取得 API 金鑰？
            </Text>
          </TouchableOpacity>
        </View>

        {/* Data Management Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="server-outline" size={24} color={colors.tint} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              資料管理
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.button, styles.dangerButton]}
            onPress={handleClearData}
          >
            <Ionicons name="trash-outline" size={20} color="#fff" />
            <Text style={styles.buttonText}>清除所有資料</Text>
          </TouchableOpacity>
        </View>

        {/* About Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="information-circle-outline" size={24} color={colors.tint} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              關於
            </Text>
          </View>

          <View style={styles.aboutInfo}>
            <Text style={[styles.appName, { color: colors.text }]}>
              Smart Receipt Ledger
            </Text>
            <Text style={[styles.version, { color: colors.tabIconDefault }]}>
              版本 1.0.0
            </Text>
            <Text style={[styles.description, { color: colors.tabIconDefault }]}>
              完全離線運作的發票記帳 App，使用本地 AI 辨識發票內容，保護您的隱私。
            </Text>
          </View>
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
  section: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 16,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currency: {
    fontSize: 18,
    marginRight: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    width: 120,
    textAlign: 'right',
  },
  hint: {
    fontSize: 14,
    marginBottom: 16,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  dangerButton: {
    backgroundColor: '#FF6B6B',
  },
  modelInfo: {
    marginBottom: 16,
  },
  modelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  value: {
    fontSize: 16,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 16,
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    textAlign: 'center',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  aboutInfo: {
    alignItems: 'center',
  },
  appName: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 4,
  },
  version: {
    fontSize: 14,
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  apiDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  apiKeyInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  apiKeyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  eyeButton: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 12,
    paddingVertical: 8,
  },
  linkText: {
    fontSize: 14,
  },
});
