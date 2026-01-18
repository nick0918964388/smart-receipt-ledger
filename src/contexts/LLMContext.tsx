/**
 * LLM Context Provider
 * Provides local LLM capabilities using react-native-executorch
 * Must wrap components that need LLM functionality
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Platform } from 'react-native';
import { llmService } from '../services/llm';
import { modelManager } from '../services/modelManager';

// Conditionally import useLLM for iOS only
let useLLM: ((config: { modelSource: string; tokenizerSource: string }) => {
  generate: (prompt: string) => Promise<string>;
  isReady: boolean;
  isGenerating: boolean;
  error: string | null;
  downloadProgress: number;
}) | null = null;

if (Platform.OS === 'ios') {
  try {
    // Dynamic import for native module
    const executorch = require('react-native-executorch');
    useLLM = executorch.useLLM;
  } catch (e) {
    console.warn('react-native-executorch not available:', e);
  }
}

interface LLMContextValue {
  isReady: boolean;
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;
  modelDownloaded: boolean;
  downloadProgress: number;
}

const LLMContext = createContext<LLMContextValue>({
  isReady: false,
  isLoading: true,
  isGenerating: false,
  error: null,
  modelDownloaded: false,
  downloadProgress: 0,
});

export function useLLMContext() {
  return useContext(LLMContext);
}

interface LLMProviderProps {
  children: ReactNode;
}

export function LLMProvider({ children }: LLMProviderProps) {
  const [modelDownloaded, setModelDownloaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Check if model is downloaded on mount
  useEffect(() => {
    async function checkModel() {
      try {
        const status = await modelManager.getStatus();
        setModelDownloaded(status.isDownloaded);
      } catch (error) {
        console.error('Failed to check model status:', error);
      } finally {
        setIsLoading(false);
      }
    }
    checkModel();
  }, []);

  // If platform doesn't support LLM or model not downloaded, provide fallback context
  if (Platform.OS !== 'ios' || !useLLM || !modelDownloaded) {
    return (
      <LLMContext.Provider
        value={{
          isReady: false,
          isLoading,
          isGenerating: false,
          error: Platform.OS !== 'ios' ? 'LLM only supported on iOS' : null,
          modelDownloaded,
          downloadProgress: 0,
        }}
      >
        {children}
      </LLMContext.Provider>
    );
  }

  // Render the actual LLM provider with hook
  return (
    <LLMProviderInner modelDownloaded={modelDownloaded} isLoading={isLoading}>
      {children}
    </LLMProviderInner>
  );
}

// Inner component that uses the useLLM hook
function LLMProviderInner({
  children,
  modelDownloaded,
  isLoading: initialLoading,
}: {
  children: ReactNode;
  modelDownloaded: boolean;
  isLoading: boolean;
}) {
  const config = llmService.getModelConfig();

  // Use the LLM hook with model paths
  const llm = useLLM!({
    modelSource: config?.modelSource || '',
    tokenizerSource: config?.tokenizerSource || '',
  });

  // Update the LLM service with the hook instance
  useEffect(() => {
    if (llm.isReady) {
      llmService.setLLMInstance({
        generate: async (prompt: string) => {
          return llm.generate(prompt);
        },
        isReady: llm.isReady,
        error: llm.error,
      });
    }

    return () => {
      llmService.clearLLMInstance();
    };
  }, [llm.isReady, llm.error]);

  return (
    <LLMContext.Provider
      value={{
        isReady: llm.isReady,
        isLoading: initialLoading || (!llm.isReady && !llm.error),
        isGenerating: llm.isGenerating,
        error: llm.error,
        modelDownloaded,
        downloadProgress: llm.downloadProgress,
      }}
    >
      {children}
    </LLMContext.Provider>
  );
}
