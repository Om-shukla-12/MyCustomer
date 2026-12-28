import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import Colors from '@/constants/Colors';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useColorScheme } from '@/components/useColorScheme';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { LoadingState } from '@/components/ui/LoadingState';
import { SectionCard } from '@/components/ui/SectionCard';
import { StatusBadge } from '@/components/ui/StatusBadge';

export type CsvImportOutcome = 'created' | 'updated' | 'skipped';
export type CsvRowStatus = 'new' | 'duplicate' | 'error';

export interface CsvImportSummary {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
}

export interface CsvImportStrategyOption<TStrategy extends string> {
  value: TStrategy;
  label: string;
}

export interface CsvImportFlowLabels {
  title: string;
  chooseFile: string;
  chooseFileHint?: string;
  parsingFile: string;
  noValidRows: string;
  readFileFailed: string;
  importFailed: string;
  summaryNew: (count: number) => string;
  summaryDuplicate: (count: number) => string;
  summaryError: (count: number) => string;
  duplicateHandling: string;
  strategySkip?: string;
  strategyUpdate?: string;
  strategyCreateNew?: string;
  viewErrors: string;
  hideErrors: string;
  rowLabel: (rowNumber: number) => string;
  confirmImport: string;
  cancelLabel?: string;
  importing: string;
  doneTitle: string;
  doneSummary: (summary: CsvImportSummary) => string;
  doneLabel: string;
  retryLabel?: string;
}

export interface CsvImportFlowProps<
  TRow extends { rowNumber: number; error?: string },
  TStrategy extends string = 'skip' | 'update' | 'createNew',
> {
  labels: CsvImportFlowLabels;
  parseCsv: (text: string) => TRow[];
  isDuplicate: (row: TRow) => Promise<boolean>;
  importRow: (row: TRow, strategy: TStrategy) => Promise<CsvImportOutcome>;
  beforeImport?: () => Promise<void>;
  onDone: () => void;
  strategies?: CsvImportStrategyOption<TStrategy>[];
  defaultStrategy?: TStrategy;
  getRowTitle?: (row: TRow) => string;
  getErrorMessage?: (error: string) => string;
  /** Optional override for reading the picked file text (defaults to SDK 57 expo-file-system File). */
  readFileText?: (asset: DocumentPicker.DocumentPickerAsset) => Promise<string>;
}

type Step = 'pick' | 'preview' | 'importing' | 'done';

type ClassifiedRow<TRow> = TRow & { status: CsvRowStatus };

async function defaultReadFileText(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (Platform.OS === 'web' && asset.file && typeof asset.file.text === 'function') {
    return asset.file.text();
  }
  const file = new File(asset.uri);
  return file.text();
}

export function CsvImportFlow<
  TRow extends { rowNumber: number; error?: string },
  TStrategy extends string = 'skip' | 'update' | 'createNew',
>({
  labels,
  parseCsv,
  isDuplicate,
  importRow,
  beforeImport,
  onDone,
  strategies,
  defaultStrategy,
  getRowTitle,
  getErrorMessage,
  readFileText = defaultReadFileText,
}: CsvImportFlowProps<TRow, TStrategy>) {
  const c = Colors[useColorScheme()];

  const resolvedStrategies: CsvImportStrategyOption<TStrategy>[] = strategies ?? [
    { value: 'skip' as TStrategy, label: labels.strategySkip ?? 'Skip' },
    { value: 'update' as TStrategy, label: labels.strategyUpdate ?? 'Update existing' },
    { value: 'createNew' as TStrategy, label: labels.strategyCreateNew ?? 'Create new' },
  ];

  const [step, setStep] = useState<Step>('pick');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<ClassifiedRow<TRow>[]>([]);
  const [strategy, setStrategy] = useState<TStrategy>(
    defaultStrategy ?? resolvedStrategies[0].value
  );
  const [showErrors, setShowErrors] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [result, setResult] = useState<CsvImportSummary>({
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
  });

  const newCount = rows.filter((r) => r.status === 'new').length;
  const duplicateCount = rows.filter((r) => r.status === 'duplicate').length;
  const errorRows = rows.filter((r) => r.status === 'error');
  const importableRows = rows.filter((r) => r.status !== 'error');

  const handlePickFile = async () => {
    setErrorMsg(null);
    let picked: DocumentPicker.DocumentPickerResult;
    try {
      picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
    } catch {
      setErrorMsg(labels.readFileFailed);
      return;
    }

    if (picked.canceled || !picked.assets?.[0]) return;

    setBusy(true);
    try {
      const text = await readFileText(picked.assets[0]);
      const parsed = parseCsv(text);
      if (parsed.length === 0) {
        setErrorMsg(labels.noValidRows);
        return;
      }

      const classified: ClassifiedRow<TRow>[] = [];
      for (const row of parsed) {
        if (row.error) {
          classified.push({ ...row, status: 'error' });
          continue;
        }
        const duplicate = await isDuplicate(row);
        classified.push({ ...row, status: duplicate ? 'duplicate' : 'new' });
      }

      setRows(classified);
      setShowErrors(false);
      setStep('preview');
    } catch {
      setErrorMsg(labels.readFileFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (importableRows.length === 0) return;

    setErrorMsg(null);
    setProgress({ done: 0, total: importableRows.length });
    setStep('importing');

    try {
      if (beforeImport) {
        await beforeImport();
      }

      let created = 0;
      let updated = 0;
      let skipped = 0;
      let failed = 0;

      for (let i = 0; i < importableRows.length; i++) {
        const row = importableRows[i];
        try {
          const outcome = await importRow(row, strategy);
          if (outcome === 'created') created++;
          else if (outcome === 'updated') updated++;
          else skipped++;
        } catch {
          failed++;
        }
        setProgress({ done: i + 1, total: importableRows.length });
      }

      setResult({ created, updated, skipped, failed });
      setStep('done');
    } catch {
      setErrorMsg(labels.importFailed);
      setStep('preview');
    }
  };

  const handleReset = () => {
    setRows([]);
    setShowErrors(false);
    setErrorMsg(null);
    setStep('pick');
  };

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <Stack.Screen options={{ title: labels.title }} />

      {step === 'pick' ? (
        <View style={styles.pickContainer}>
          {busy ? (
            <LoadingState message={labels.parsingFile} />
          ) : (
            <>
              {errorMsg ? (
                <ErrorBanner
                  message={errorMsg}
                  retryLabel={labels.retryLabel ?? labels.chooseFile}
                  onRetry={handlePickFile}
                  style={styles.banner}
                />
              ) : null}
              <EmptyState
                icon="document-text-outline"
                title={labels.title}
                description={labels.chooseFileHint}
                actionLabel={labels.chooseFile}
                actionIcon="folder-open-outline"
                onAction={handlePickFile}
              />
            </>
          )}
        </View>
      ) : null}

      {step === 'preview' ? (
        <ScrollView contentContainerStyle={styles.content}>
          {errorMsg ? (
            <ErrorBanner
              message={errorMsg}
              retryLabel={labels.retryLabel}
              onRetry={importableRows.length > 0 ? handleConfirm : undefined}
            />
          ) : null}

          <SectionCard>
            <View style={[styles.summaryRow, { borderBottomColor: c.border, borderBottomWidth: duplicateCount > 0 || errorRows.length > 0 ? StyleSheet.hairlineWidth : 0 }]}>
              <Text style={[styles.summaryText, { color: c.text }]}>{labels.summaryNew(newCount)}</Text>
              <StatusBadge label={String(newCount)} tone={newCount > 0 ? 'success' : 'neutral'} numeric />
            </View>
            {duplicateCount > 0 ? (
              <View style={[styles.summaryRow, { borderBottomColor: c.border, borderBottomWidth: errorRows.length > 0 ? StyleSheet.hairlineWidth : 0 }]}>
                <Text style={[styles.summaryText, { color: c.text }]}>
                  {labels.summaryDuplicate(duplicateCount)}
                </Text>
                <StatusBadge label={String(duplicateCount)} tone="warning" numeric />
              </View>
            ) : null}
            {errorRows.length > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryText, { color: c.danger }]}>
                  {labels.summaryError(errorRows.length)}
                </Text>
                <StatusBadge label={String(errorRows.length)} tone="danger" numeric />
              </View>
            ) : null}
          </SectionCard>

          {duplicateCount > 0 ? (
            <SectionCard title={labels.duplicateHandling}>
              {resolvedStrategies.map((option, idx) => {
                const selected = strategy === option.value;
                const isLast = idx === resolvedStrategies.length - 1;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setStrategy(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    android_ripple={Platform.OS === 'android' ? { color: c.surfaceAlt } : undefined}
                    style={({ pressed }) => [
                      styles.optionRow,
                      {
                        borderBottomColor: c.border,
                        borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                        backgroundColor: pressed && Platform.OS !== 'android' ? c.surfaceAlt : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.optionLabel, { color: c.text }]}>{option.label}</Text>
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={selected ? c.accent : c.textMuted}
                    />
                  </Pressable>
                );
              })}
            </SectionCard>
          ) : null}

          {errorRows.length > 0 ? (
            <View style={styles.errorSection}>
              <Pressable
                onPress={() => setShowErrors((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showErrors }}
                style={styles.errorsToggle}
              >
                <Text style={[styles.errorsToggleText, { color: c.accent }]}>
                  {showErrors ? labels.hideErrors : labels.viewErrors}
                </Text>
                <Ionicons
                  name={showErrors ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={c.accent}
                />
              </Pressable>
              {showErrors ? (
                <SectionCard>
                  {errorRows.map((row, idx) => {
                    const rowTitle = getRowTitle?.(row);
                    const errorText = row.error
                      ? (getErrorMessage ? getErrorMessage(row.error) : row.error)
                      : '';
                    return (
                      <View
                        key={`${row.rowNumber}-${idx}`}
                        style={[
                          styles.errorRow,
                          {
                            borderBottomColor: c.border,
                            borderBottomWidth: idx === errorRows.length - 1 ? 0 : StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        <Text style={[styles.errorRowTitle, tabularNums, { color: c.text }]}>
                          {labels.rowLabel(row.rowNumber)}
                          {rowTitle ? `: ${rowTitle}` : ''}
                        </Text>
                        {errorText ? (
                          <Text style={[styles.errorRowMsg, { color: c.danger }]}>{errorText}</Text>
                        ) : null}
                      </View>
                    );
                  })}
                </SectionCard>
              ) : null}
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              label={labels.confirmImport}
              variant="primary"
              size="lg"
              fullWidth
              disabled={importableRows.length === 0}
              onPress={handleConfirm}
            />
            <Button
              label={labels.cancelLabel ?? labels.chooseFile}
              variant="outline"
              size="md"
              fullWidth
              onPress={handleReset}
            />
          </View>
        </ScrollView>
      ) : null}

      {step === 'importing' ? (
        <LoadingState
          message={
            progress.total > 0
              ? `${labels.importing} (${progress.done}/${progress.total})`
              : labels.importing
          }
        />
      ) : null}

      {step === 'done' ? (
        <EmptyState
          icon={result.failed > 0 ? 'warning-outline' : 'checkmark-circle-outline'}
          title={labels.doneTitle}
          description={labels.doneSummary(result)}
          actionLabel={labels.doneLabel}
          onAction={onDone}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pickContainer: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  banner: {
    marginTop: spacing.lg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  summaryText: {
    ...typography.body,
    flex: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  optionLabel: {
    ...typography.body,
    flex: 1,
  },
  errorSection: {
    gap: spacing.sm,
  },
  errorsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 36,
    paddingHorizontal: spacing.xs,
  },
  errorsToggleText: {
    ...typography.meta,
    fontWeight: '600',
  },
  errorRow: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    gap: 2,
  },
  errorRowTitle: {
    ...typography.meta,
    fontWeight: '600',
  },
  errorRowMsg: {
    ...typography.caption,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
