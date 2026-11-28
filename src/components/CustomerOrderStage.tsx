import React, { useEffect, useRef, useState } from 'react';
import { getOrderStage } from '@/utils/orderStage';
import cooking from '@/assets/order-stages/cooking.asset.json';
import preparing from '@/assets/order-stages/preparing.asset.json';
import plating from '@/assets/order-stages/plating.asset.json';
import packing from '@/assets/order-stages/packing.asset.json';
import delivery from '@/assets/order-stages/delivery.asset.json';
import serving from '@/assets/order-stages/serving.asset.json';

const images = { cooking, preparing, plating, packing, delivery, serving };

export function CustomerOrderStage({ status, takeaway = false }: { status: string; takeaway?: boolean }) {
  const info = getOrderStage(status, takeaway);
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [info?.stage]);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const update = (inView: boolean) => setVisible(inView && !document.hidden);
    let inView = false;
    const observer = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? false; update(inView); });
    const onVisibility = () => update(inView);
    observer.observe(node);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [info?.stage]);
  if (!info) return null;
  return (
    <div ref={root} className={`customer-order-stage flex items-center gap-3 py-2 ${visible ? 'is-visible' : ''}`} role="status" aria-label={info.label}>
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-background">
        {!failed && <img key={info.stage} src={images[info.stage].url} alt="" width={80} height={80} loading="lazy" decoding="async" className="customer-order-stage-image h-full w-full object-contain" onError={() => setFailed(true)} />}
      </div>
      <p className="min-w-0 text-sm font-semibold text-foreground">{info.label}</p>
    </div>
  );
}