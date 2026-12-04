import { DataList } from '@chakra-ui/react';
import type { ReactNode } from 'react';

export interface SettingsRowProps {
  label: string;
  children: ReactNode;
}

/**
 * One Settings row: label left, value right-aligned and allowed to wrap. Values that are not yet
 * known are passed as an empty string, never a placeholder dash.
 */
export function SettingsRow({ label, children }: SettingsRowProps) {
  return (
    <DataList.Item justifyContent="space-between" alignItems="center" minH="12">
      <DataList.ItemLabel color="fg">{label}</DataList.ItemLabel>
      <DataList.ItemValue justifyContent="flex-end" textAlign="end" wordBreak="break-word">
        {children}
      </DataList.ItemValue>
    </DataList.Item>
  );
}
