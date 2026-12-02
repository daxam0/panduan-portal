import { createContext, useContext, type ReactNode } from 'react';
import type { MasterDokumen, StrukturBagian } from '../types/portal';

export interface PortalLinkContextValue {
  documents: MasterDokumen[];
  sections: StrukturBagian[];
  currentDocId?: string;
  canViewDrafts: boolean;
  onOpenDocLink?: (docId: string, sectionId?: string) => void;
}

const PortalLinkContext = createContext<PortalLinkContextValue>({
  documents: [],
  sections: [],
  canViewDrafts: true,
});

export function PortalLinkProvider({
  value,
  children,
}: {
  value: PortalLinkContextValue;
  children: ReactNode;
}) {
  return (
    <PortalLinkContext.Provider value={value}>
      {children}
    </PortalLinkContext.Provider>
  );
}

export function usePortalLinks(): PortalLinkContextValue {
  return useContext(PortalLinkContext);
}
