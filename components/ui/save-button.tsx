'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { Button } from './button';

/**
 * Botón de guardado con estado de carga real (deshabilitado y con spinner) y confirmación visual,
 * para evitar dobles clics. `onSave` espera la respuesta del servidor y devuelve `true` si se guardó.
 */
export function SaveButton({ onSave, children = 'Guardar', savedText = 'Guardado', disabled, small, className, variant = 'primary', type = 'button', form }: {
  onSave: () => boolean | Promise<boolean>; children?: React.ReactNode; savedText?: string; disabled?: boolean; small?: boolean; className?: string;
  variant?: 'default' | 'primary'; type?: 'button' | 'submit'; form?: string;
}) {
  const [fase, setFase] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const lock=useRef(false);
  async function click(e: React.MouseEvent) {
    if (type === 'submit') e.preventDefault();
    if (lock.current || fase !== 'idle') return;
    lock.current=true;
    setFase('saving');
    try {
      if (await onSave()) {
        setFase('saved');
        timers.current.push(setTimeout(() => setFase('idle'), 1600));
      } else setFase('idle');
    } finally {lock.current=false;}
  }
  return (
    <Button type={type} form={form} variant={fase === 'saved' ? 'default' : variant} small={small} onClick={click} disabled={disabled || fase === 'saving'} aria-busy={fase === 'saving'}
      className={`${fase === 'saved' ? 'border-ok bg-ok-bg text-ok ' : ''}${className ?? ''}`}>
      {fase === 'saving' ? <><LoaderCircle className="animate-spin" aria-hidden="true" />Guardando...</>
        : fase === 'saved' ? <><Check aria-hidden="true" />{savedText}</> : children}
    </Button>
  );
}
