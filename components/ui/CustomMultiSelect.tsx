'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, X } from 'lucide-react';

export interface CustomMultiSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface CustomMultiSelectProps {
  value: string[];
  onChange: (value: string[]) => void;
  options: (CustomMultiSelectOption | string)[];
  placeholder?: string;
  allOptionLabel?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  dropdownClassName?: string;
  id?: string;
  size?: 'sm' | 'md';
}

export function CustomMultiSelect({
  value = [],
  onChange,
  options,
  placeholder = 'Todos los estados',
  allOptionLabel = 'Todos los estados',
  disabled = false,
  className = '',
  buttonClassName = '',
  dropdownClassName = '',
  id,
  size = 'sm',
}: CustomMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean }>({
    top: 0,
    left: 0,
    width: 0,
    openUp: false,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Normalizar opciones
  const normalizedOptions: CustomMultiSelectOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  // Filtrar valores válidos seleccionados (excluyendo 'todos')
  const selectedValues = value.filter((v) => v !== 'todos' && v !== '');
  const isAllSelected = selectedValues.length === 0 || value.includes('todos');

  // Calcular posición fixed para el dropdown flotante
  const updateCoords = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dropdownHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < dropdownHeight && rect.top > dropdownHeight;

    const top = openUp ? rect.top - 6 : rect.bottom + 6;
    let left = rect.left;
    const width = Math.max(rect.width, 220);

    if (left + width > window.innerWidth - 16) {
      left = window.innerWidth - width - 16;
    }
    if (left < 16) {
      left = 16;
    }

    setCoords({ top, left, width, openUp });
  };

  useEffect(() => {
    if (!isOpen) return;
    updateCoords();
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [isOpen]);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Cerrar con Escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Toggle de un valor individual
  const toggleOption = (optValue: string) => {
    if (optValue === 'todos') {
      onChange([]);
      return;
    }

    let nextValues: string[];
    if (selectedValues.includes(optValue)) {
      nextValues = selectedValues.filter((v) => v !== optValue);
    } else {
      nextValues = [...selectedValues, optValue];
    }
    onChange(nextValues);
  };

  // Limpiar toda la selección
  const clearSelection = () => {
    onChange([]);
  };

  const paddingY = size === 'sm' ? 'py-2 px-3 text-xs' : 'py-2.5 px-3.5 text-sm';

  // Obtener etiquetas de elementos seleccionados para mostrar en el trigger
  const selectedLabels = selectedValues
    .map((v) => normalizedOptions.find((opt) => opt.value === v)?.label || v);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Botón Principal (Trigger) */}
      <button
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            updateCoords();
            setIsOpen(!isOpen);
          }
        }}
        className={`w-full ${paddingY} bg-white dark:bg-slate-800 border rounded-xl text-left outline-none transition-all flex items-center justify-between cursor-pointer shadow-2xs ${
          isAllSelected ? 'font-normal' : 'font-medium'
        } ${
          isOpen
            ? 'border-purple-600 ring-2 ring-purple-600/15'
            : isAllSelected
            ? 'border-gray-200 dark:border-white/10 hover:border-purple-400'
            : 'border-purple-300 dark:border-purple-700/60 bg-purple-50/20 dark:bg-purple-950/20 hover:border-purple-500'
        } ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-100 dark:bg-slate-900' : ''} ${buttonClassName}`}
      >
        <div className="truncate pr-2 flex items-center gap-1.5 min-w-0 flex-1">
          {isAllSelected ? (
            <span className="text-gray-400 dark:text-gray-500 font-normal truncate">
              {placeholder}
            </span>
          ) : selectedValues.length === 1 ? (
            <span className="text-gray-900 dark:text-gray-100 font-semibold truncate">
              {selectedLabels[0]}
            </span>
          ) : (
            <div className="flex items-center gap-1.5 truncate">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200 shrink-0">
                {selectedValues.length}
              </span>
              <span className="text-gray-900 dark:text-gray-100 font-semibold truncate text-xs">
                {selectedLabels.join(', ')}
              </span>
            </div>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          } ${
            isAllSelected
              ? 'text-gray-400 dark:text-gray-500'
              : 'text-purple-600 dark:text-purple-400'
          }`}
        />
      </button>

      {/* Menú Desplegable Flotante (Portal) */}
      {isOpen &&
        mounted &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUp ? 'translateY(-100%)' : 'none',
              zIndex: 9999,
            }}
            className={`bg-white dark:bg-slate-800 border border-purple-200 dark:border-white/10 rounded-xl shadow-2xl p-1.5 max-h-72 overflow-y-auto space-y-1 animate-in fade-in duration-150 ${dropdownClassName}`}
          >
            {/* Opción 1: Todos los estados (Restablecer selección) */}
            <button
              type="button"
              onClick={() => toggleOption('todos')}
              className={`w-full px-3 py-2 text-left text-xs rounded-lg transition-colors flex items-center justify-between cursor-pointer ${
                isAllSelected
                  ? 'bg-purple-600 text-white font-bold shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-700 font-normal'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <div
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    isAllSelected
                      ? 'border-white bg-white text-purple-600'
                      : 'border-gray-300 dark:border-white/20 bg-white dark:bg-slate-700'
                  }`}
                >
                  {isAllSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <span className="truncate">{allOptionLabel}</span>
              </div>
              {isAllSelected && <span className="text-[10px] font-bold uppercase opacity-90">Activo</span>}
            </button>

            {/* Separador sutil */}
            <div className="border-t border-gray-100 dark:border-white/10 my-1" />

            {/* Lista de estados seleccionables con checkbox */}
            {normalizedOptions
              .filter((opt) => opt.value !== 'todos')
              .map((opt) => {
                const isSelected = selectedValues.includes(opt.value);

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleOption(opt.value)}
                    className={`w-full px-3 py-2 text-left text-xs rounded-lg transition-colors flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-bold border-l-2 border-purple-600'
                        : 'text-gray-700 dark:text-gray-200 hover:bg-purple-50/60 dark:hover:bg-purple-950/20 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate min-w-0 pr-2">
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-purple-600 border-purple-600 text-white'
                            : 'border-gray-300 dark:border-white/20 bg-white dark:bg-slate-700'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="truncate">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="text-[10px] block truncate text-gray-400 font-normal">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

            {/* Pie de acción dentro del dropdown */}
            {!isAllSelected && (
              <div className="pt-2 mt-1 border-t border-gray-100 dark:border-white/10 flex items-center justify-between px-2 text-[11px]">
                <span className="text-gray-500 font-medium">
                  {selectedValues.length} de {normalizedOptions.length - 1} estados
                </span>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-purple-600 dark:text-purple-400 hover:underline font-bold cursor-pointer"
                >
                  Restablecer a todos
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
