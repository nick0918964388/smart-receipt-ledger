/**
 * Database Context Provider
 * Provides database access throughout the app
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { databaseService } from '@/src/services/database';

interface DatabaseContextType {
  databaseService: typeof databaseService;
  isReady: boolean;
  error: Error | null;
}

const DatabaseContext = createContext<DatabaseContextType | null>(null);

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const initDatabase = async () => {
      try {
        await databaseService.initialize();
        setIsReady(true);
      } catch (err) {
        console.error('Failed to initialize database:', err);
        setError(err instanceof Error ? err : new Error('Database initialization failed'));
      }
    };

    initDatabase();

    return () => {
      databaseService.close();
    };
  }, []);

  return (
    <DatabaseContext.Provider
      value={{
        databaseService,
        isReady,
        error,
      }}
    >
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase() {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within a DatabaseProvider');
  }
  return context;
}
