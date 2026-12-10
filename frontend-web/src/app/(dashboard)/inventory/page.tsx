import React, { Suspense } from 'react';
import { InventoryBoard } from '@/features/inventory/components/InventoryBoard';

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading catalog...</div>}>
      <InventoryBoard />
    </Suspense>
  );
}
