'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  Building2,
  TrendingUp,
  TrendingDown,
  Clock,
  Check,
  CheckCircle2,
  XCircle,
  Hourglass,
  Layers,
  Search,
  Filter,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  FileText,
  SlidersHorizontal,
  DollarSign,
  Briefcase,
  GitCompare,
  RotateCcw,
  Receipt,
  UserCheck,
  UserX,
  X,
  Calendar,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
  Download,
  Upload,
  Paperclip,
  FileClock,
  AlertCircle,
  Ban,
  Image as ImageIcon,
} from 'lucide-react';
import { MOCK_PROFORMAS, MOCK_EXECUTIVES, MOCK_CLIENTS, MOCK_AUDIT } from '@/lib/mock-data';
import { DashboardFiltersState, Proforma, TipoServicioFacturacion } from '@/lib/types';
import { formatCurrency, cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { Tooltip } from '@/components/ui/tooltip';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { CustomMultiSelect } from '@/components/ui/CustomMultiSelect';
import { exportTableToPDF } from '@/lib/export-pdf';

type DashboardTab = 'comercial' | 'ejecutivos' | 'analistas' | 'clientes';
type JefeKpiFilterType = 'todos' | 'aprobadas' | 'revision' | 'rechazadas' | 'facturadas' | 'pendientes_facturar';

const TIPOS_SERVICIO_FACTURACION: TipoServicioFacturacion[] = [
  'Distribución',
  'Carga valorada',
  'DD',
  'COD',
  'Logística',
  'Otro',
];

function getTipoServicioBadgeClass(tipo?: string) {
  switch (tipo) {
    case 'Distribución':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/60';
    case 'Carga valorada':
      return 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60';
    case 'DD':
      return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800/60';
    case 'COD':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60';
    case 'Logística':
      return 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800/60';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

const MESES_ES_INDEX: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

function getSemaforoPeriodoEntrega(p: Proforma) {
  let meses = p.mesesAntiguedadOF;

  if (meses === undefined && p.periodoEntregaOF) {
    const match = p.periodoEntregaOF.toLowerCase().match(/(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+(\d{4})/);
    if (match) {
      const mesIdx = MESES_ES_INDEX[match[1]];
      const year = parseInt(match[2], 10);
      // Referencia del período actual del dashboard: Septiembre 2026
      const refYear = 2026;
      const refMonth = 8; // Septiembre (0-indexed)
      meses = Math.max(1, (refYear - year) * 12 + (refMonth - mesIdx));
    }
  }

  const antiguedad = meses ?? 1;

  if (antiguedad >= 3) {
    return {
      antiguedad,
      badgeClass:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60',
      dotClass: 'bg-rose-500 ring-2 ring-rose-200 dark:ring-rose-900/70',
      tagClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200',
      mesesLabel: antiguedad === 3 ? '3 meses' : `${antiguedad} meses`,
      tooltip: `Antigüedad crítica (${antiguedad} meses o más)`,
      pdfEstado: `Rojo (${antiguedad} meses)`,
    };
  }

  if (antiguedad === 2) {
    return {
      antiguedad,
      badgeClass:
        'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60',
      dotClass: 'bg-amber-400 ring-2 ring-amber-200 dark:ring-amber-900/70',
      tagClass: 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200',
      mesesLabel: '2 meses',
      tooltip: 'Antigüedad intermedia (2 meses)',
      pdfEstado: 'Amarillo (2 meses)',
    };
  }

  return {
    antiguedad,
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60',
    dotClass: 'bg-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900/70',
    tagClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200',
    mesesLabel: '1 mes',
    tooltip: 'Antigüedad reciente (1 mes)',
    pdfEstado: 'Verde (1 mes)',
  };
}

interface DashboardFiltersPanelProps {
  tab: 'comercial' | 'ejecutivos' | 'clientes';
  totalFoundText: string;
  filters: DashboardFiltersState;
  setFilters: React.Dispatch<React.SetStateAction<DashboardFiltersState>>;
  searchTerm?: string;
  setSearchTerm?: (term: string) => void;
  activeFiltersCount: number;
  resetFilters: () => void;
  isFilterPanelOpen: boolean;
  setIsFilterPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

function DashboardFiltersPanel({
  tab,
  totalFoundText,
  filters,
  setFilters,
  searchTerm = '',
  setSearchTerm,
  activeFiltersCount,
  resetFilters,
  isFilterPanelOpen,
  setIsFilterPanelOpen,
}: DashboardFiltersPanelProps) {
  return (
    <div className="px-3.5 sm:px-4 py-3 sm:py-3.5 transition-all duration-300">
      {/* Header del Panel de Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {/* Título con su icono */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold shrink-0 shadow-2xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-900 dark:text-white">
              Filtros
            </span>
            {activeFiltersCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 shadow-2xs">
                {activeFiltersCount} activo{activeFiltersCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Número de proformas/elementos encontrados + Botones Limpiar y Filtros */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span className="text-xs text-purple-800 dark:text-purple-300 font-bold bg-purple-50 dark:bg-purple-950/50 px-2.5 py-1 rounded-lg border border-purple-100 dark:border-purple-900/50">
            {totalFoundText}
          </span>

          <button
            type="button"
            disabled={activeFiltersCount === 0}
            onClick={resetFilters}
            title={activeFiltersCount > 0 ? 'Restablecer todos los filtros' : 'No hay filtros activos para limpiar'}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg border flex items-center gap-1 transition-all shadow-2xs ${activeFiltersCount > 0
              ? 'bg-purple-50 hover:bg-purple-100 text-purple-700 hover:text-purple-900 border-purple-200/80 dark:bg-purple-950/60 dark:hover:bg-purple-900/80 dark:text-purple-300 dark:border-purple-800/60 cursor-pointer active:scale-95'
              : 'bg-gray-50 dark:bg-slate-800/40 text-gray-400 dark:text-gray-600 border-gray-200/70 dark:border-white/5 cursor-not-allowed opacity-60'
              }`}
          >
            <RotateCcw className={`w-3 h-3 ${activeFiltersCount > 0 ? 'text-purple-600 dark:text-purple-400' : 'text-gray-400 dark:text-gray-600'}`} />
            <span>Limpiar</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFilterPanelOpen((prev) => !prev)}
            className={`px-3 py-1 text-xs rounded-lg font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5 border shadow-xs ${isFilterPanelOpen
              ? 'bg-purple-600 text-white border-purple-600 shadow-purple-600/20'
              : 'bg-purple-50/80 hover:bg-purple-100 dark:bg-slate-800 text-purple-900 dark:text-purple-200 border-purple-200 dark:border-white/10'
              }`}
            title={isFilterPanelOpen ? 'Contraer filtros' : 'Desplegar filtros'}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filtros</span>
            {isFilterPanelOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Chips cuando está contraído pero hay filtros activos */}
      {!isFilterPanelOpen && activeFiltersCount > 0 && (
        <div className="pt-2.5 mt-2.5 border-t border-purple-100 dark:border-white/10 flex items-center gap-1.5 flex-wrap text-xs animate-in fade-in duration-150">
          <span className="text-[11px] font-bold text-gray-500">Filtros activos:</span>
          {filters.periodo !== 'mes' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Período: {filters.periodo}
              <button type="button" onClick={() => setFilters(p => ({ ...p, periodo: 'mes' }))} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {tab === 'ejecutivos' && filters.clienteId && filters.clienteId !== 'todos' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Cliente: {MOCK_CLIENTS.find(c => c.id === filters.clienteId)?.razonSocial || filters.clienteId}
              <button type="button" onClick={() => setFilters(p => ({ ...p, clienteId: 'todos' }))} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {(tab === 'comercial' || tab === 'ejecutivos') && filters.ejecutivoId !== 'todos' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Analista: {MOCK_EXECUTIVES.find(e => e.id === filters.ejecutivoId)?.nombre || filters.ejecutivoId}
              <button type="button" onClick={() => setFilters(p => ({ ...p, ejecutivoId: 'todos' }))} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {tab !== 'ejecutivos' && filters.clienteId && filters.clienteId !== 'todos' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Cliente: {MOCK_CLIENTS.find(c => c.id === filters.clienteId)?.razonSocial || filters.clienteId}
              <button type="button" onClick={() => setFilters(p => ({ ...p, clienteId: 'todos' }))} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {tab === 'comercial' && (() => {
            const estados = Array.isArray(filters.estadoProforma)
              ? filters.estadoProforma.filter((e) => e !== 'todos' && e !== '')
              : filters.estadoProforma && filters.estadoProforma !== 'todos'
                ? [filters.estadoProforma]
                : [];
            return estados.map((est) => (
              <span
                key={est}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
              >
                Estado: {est}
                <button
                  type="button"
                  onClick={() =>
                    setFilters((p) => ({
                      ...p,
                      estadoProforma: Array.isArray(p.estadoProforma)
                        ? p.estadoProforma.filter((e) => e !== est)
                        : [],
                    }))
                  }
                  className="hover:text-purple-950 cursor-pointer"
                  title={`Quitar filtro ${est}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ));
          })()}
          {tab === 'comercial' && filters.version !== 'todos' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Versión: {filters.version}
              <button type="button" onClick={() => setFilters(p => ({ ...p, version: 'todos' }))} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {tab === 'comercial' && filters.motivoRechazo !== 'todos' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Motivo: {filters.motivoRechazo}
              <button type="button" onClick={() => setFilters(p => ({ ...p, motivoRechazo: 'todos' }))} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {tab === 'comercial' && searchTerm && searchTerm.trim() !== '' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              Búsqueda: &ldquo;{searchTerm}&rdquo;
              <button type="button" onClick={() => setSearchTerm && setSearchTerm('')} className="hover:text-purple-950 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Contenido desplegable con inputs */}
      {isFilterPanelOpen && (
        <div className="pt-3 mt-2.5 border-t border-purple-100 dark:border-white/10 space-y-3 animate-in fade-in zoom-in-98 duration-200">
          {/* Caso 1: Dashboard Comercial (6 selects + barra de búsqueda) */}
          {tab === 'comercial' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                {/* 1. Periodo */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-purple-600" />
                    <span>Período</span>
                  </label>
                  <CustomSelect
                    value={filters.periodo}
                    onChange={(val) => setFilters((prev) => ({ ...prev, periodo: val as any }))}
                    placeholder=""
                    options={[
                      { value: 'hoy', label: 'Hoy' },
                      { value: 'semana', label: 'Esta semana' },
                      { value: 'mes', label: 'Este mes' },
                      { value: 'trimestre', label: 'Tercer trimestre (Q3)' },
                      { value: 'ano', label: 'Año 2026' },
                      { value: 'todos', label: 'Todo el historial' },
                    ]}
                  />
                </div>

                {/* 2. Analista */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    <Users className="w-3 h-3 text-purple-600" />
                    <span>Analista</span>
                  </label>
                  <CustomSelect
                    value={filters.ejecutivoId}
                    onChange={(val) => setFilters((prev) => ({ ...prev, ejecutivoId: val }))}
                    placeholder=""
                    options={[
                      { value: 'todos', label: 'Todos los analistas' },
                      ...MOCK_EXECUTIVES.map((exe) => ({ value: exe.id, label: exe.nombre })),
                    ]}
                  />
                </div>

                {/* 3. Cliente */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-purple-600" />
                    <span>Cliente</span>
                  </label>
                  <CustomSelect
                    value={filters.clienteId || 'todos'}
                    onChange={(val) => setFilters((prev) => ({ ...prev, clienteId: val }))}
                    placeholder=""
                    options={[
                      { value: 'todos', label: 'Todos los clientes' },
                      ...MOCK_CLIENTS.map((cli) => ({ value: cli.id, label: cli.razonSocial })),
                    ]}
                  />
                </div>

                {/* 4. Estado Proforma */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    <FileText className="w-3 h-3 text-purple-600" />
                    <span>Estado proforma</span>
                  </label>
                  <CustomMultiSelect
                    value={
                      Array.isArray(filters.estadoProforma)
                        ? filters.estadoProforma
                        : filters.estadoProforma && filters.estadoProforma !== 'todos'
                          ? [filters.estadoProforma]
                          : []
                    }
                    onChange={(vals) => setFilters((prev) => ({ ...prev, estadoProforma: vals }))}
                    placeholder="Todos los estados"
                    allOptionLabel="Todos los estados"
                    options={[
                      { value: 'Pendiente', label: 'Pendiente' },
                      { value: 'Pendiente de validación', label: 'Pendiente de validación' },
                      { value: 'Aprobada por Cliente', label: 'Aprobada por cliente' },
                      { value: 'Facturado', label: 'Facturado' },
                      { value: 'Rechazada v1', label: 'Rechazada v1' },
                      { value: 'Derivada a KAM', label: 'Derivada a KAM' },
                      { value: 'Rechazada', label: 'Rechazada' },
                      { value: 'Tarifas Corregidas por Pricing', label: 'Tarifas corregidas por Pricing' },
                    ]}
                  />
                </div>

                {/* 5. Versión */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    <Layers className="w-3 h-3 text-purple-600" />
                    <span>Versión</span>
                  </label>
                  <CustomSelect
                    value={filters.version}
                    onChange={(val) => setFilters((prev) => ({ ...prev, version: val }))}
                    placeholder=""
                    options={[
                      { value: 'todos', label: 'Todas las versiones' },
                      { value: 'v1', label: 'v1 (Original)' },
                      { value: 'v2', label: 'v2 (Ajustada)' },
                      { value: 'v3', label: 'v3 (Crítica)' },
                    ]}
                  />
                </div>

                {/* 6. Motivo de Rechazo */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-purple-600" />
                    <span>Motivo de rechazo</span>
                  </label>
                  <CustomSelect
                    value={filters.motivoRechazo}
                    onChange={(val) => setFilters((prev) => ({ ...prev, motivoRechazo: val }))}
                    placeholder=""
                    options={[
                      { value: 'todos', label: 'Todos los motivos' },
                      { value: 'Diferencia en medidas / medidas de SKUs', label: 'Diferencia en medidas' },
                      { value: 'Inconsistencia en Tarifas / Descuentos negociados', label: 'Inconsistencia en tarifas' },
                      { value: 'Discrepancia comercial no resuelta en V3', label: 'Discrepancia en V3' },
                    ]}
                  />
                </div>
              </div>

              {/* Input Búsqueda en tiempo real */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm && setSearchTerm(e.target.value)}
                  placeholder="Buscar en tiempo real por RUT, Razón Social del Cliente, ID de Proforma o Analista..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-gray-50 dark:bg-slate-800 border border-purple-200/80 dark:border-white/10 rounded-xl font-normal text-gray-600 dark:text-gray-300 placeholder:text-gray-400 dark:placeholder:text-gray-500 placeholder:font-normal focus:border-purple-500 focus:ring-1 focus:ring-purple-500/20 outline-none shadow-2xs"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm && setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5 rounded-full hover:bg-gray-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    title="Borrar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </>
          )}

          {/* Caso 2: KPIs por Analista (Periodo, Cliente, Analista) */}
          {tab === 'ejecutivos' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {/* 1. Periodo */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-purple-600" />
                  <span>Período</span>
                </label>
                <CustomSelect
                  value={filters.periodo}
                  onChange={(val) => setFilters((prev) => ({ ...prev, periodo: val as any }))}
                  placeholder=""
                  options={[
                    { value: 'hoy', label: 'Hoy' },
                    { value: 'semana', label: 'Esta semana' },
                    { value: 'mes', label: 'Este mes' },
                    { value: 'trimestre', label: 'Tercer trimestre (Q3)' },
                    { value: 'ano', label: 'Año 2026' },
                    { value: 'todos', label: 'Todo el historial' },
                  ]}
                />
              </div>

              {/* 2. Cliente */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-purple-600" />
                  <span>Cliente</span>
                </label>
                <CustomSelect
                  value={filters.clienteId || 'todos'}
                  onChange={(val) => setFilters((prev) => ({ ...prev, clienteId: val }))}
                  placeholder=""
                  options={[
                    { value: 'todos', label: 'Todos los clientes' },
                    ...MOCK_CLIENTS.map((cli) => ({ value: cli.id, label: cli.razonSocial })),
                  ]}
                />
              </div>

              {/* 3. Analista */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Users className="w-3 h-3 text-purple-600" />
                  <span>Analista</span>
                </label>
                <CustomSelect
                  value={filters.ejecutivoId}
                  onChange={(val) => setFilters((prev) => ({ ...prev, ejecutivoId: val }))}
                  placeholder=""
                  options={[
                    { value: 'todos', label: 'Todos los analistas' },
                    ...MOCK_EXECUTIVES.map((exe) => ({ value: exe.id, label: exe.nombre })),
                  ]}
                />
              </div>
            </div>
          )}

          {/* Caso 3: KPIs por Cliente (Periodo, Cliente) */}
          {tab === 'clientes' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-w-2xl">
              {/* 1. Periodo */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-purple-600" />
                  <span>Período</span>
                </label>
                <CustomSelect
                  value={filters.periodo}
                  onChange={(val) => setFilters((prev) => ({ ...prev, periodo: val as any }))}
                  placeholder=""
                  options={[
                    { value: 'hoy', label: 'Hoy' },
                    { value: 'semana', label: 'Esta semana' },
                    { value: 'mes', label: 'Este mes' },
                    { value: 'trimestre', label: 'Tercer trimestre (Q3)' },
                    { value: 'ano', label: 'Año 2026' },
                    { value: 'todos', label: 'Todo el historial' },
                  ]}
                />
              </div>

              {/* 2. Cliente */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-purple-600" />
                  <span>Cliente</span>
                </label>
                <CustomSelect
                  value={filters.clienteId || 'todos'}
                  onChange={(val) => setFilters((prev) => ({ ...prev, clienteId: val }))}
                  placeholder=""
                  options={[
                    { value: 'todos', label: 'Todos los clientes' },
                    ...MOCK_CLIENTS.map((cli) => ({ value: cli.id, label: cli.razonSocial })),
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Componente unificado de paginación para las tablas de Jefatura (máximo 10 filas por página)
interface TablePaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage?: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

function TablePagination({
  currentPage,
  totalItems,
  itemsPerPage = 10,
  onPageChange,
  itemLabel = 'registros',
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);

  return (
    <div className="p-4 border-t border-purple-100 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 bg-white/50 dark:bg-slate-900/40">
      <div>
        {totalItems > 0 ? (
          <span>
            Mostrando <span className="font-bold text-gray-900 dark:text-white">{startIndex + 1}</span> a{' '}
            <span className="font-bold text-gray-900 dark:text-white">{endIndex}</span> de{' '}
            <span className="font-bold text-purple-700 dark:text-purple-300">{totalItems}</span> {itemLabel}
          </span>
        ) : (
          <span>0 {itemLabel} encontrados</span>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          {/* Botón Anterior */}
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            disabled={safePage === 1}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg border flex items-center gap-1 transition-all ${safePage === 1
              ? 'border-gray-200 dark:border-white/5 text-gray-400 dark:text-gray-600 bg-gray-50 dark:bg-slate-800/40 cursor-not-allowed opacity-60'
              : 'border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 shadow-2xs cursor-pointer active:scale-95'
              }`}
            title="Página anterior"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Anterior</span>
          </button>

          {/* Números de página */}
          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
              const isActive = page === safePage;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => onPageChange(page)}
                  className={`w-7 h-7 text-xs rounded-lg font-bold flex items-center justify-center transition-all ${isActive
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'border border-purple-200/80 dark:border-white/10 text-gray-700 dark:text-gray-300 bg-white dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 cursor-pointer shadow-2xs'
                    }`}
                  title={`Ir a página ${page}`}
                >
                  {page}
                </button>
              );
            })}
          </div>

          {/* Botón Siguiente */}
          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            disabled={safePage === totalPages}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg border flex items-center gap-1 transition-all ${safePage === totalPages
              ? 'border-gray-200 dark:border-white/5 text-gray-400 dark:text-gray-600 bg-gray-50 dark:bg-slate-800/40 cursor-not-allowed opacity-60'
              : 'border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 shadow-2xs cursor-pointer active:scale-95'
              }`}
            title="Página siguiente"
          >
            <span>Siguiente</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function JefeDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<DashboardTab>('comercial');
  const [kpiFilter, setKpiFilter] = useState<JefeKpiFilterType>('todos');
  const [tipoServicioFilter, setTipoServicioFilter] = useState<string>('todos');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  // Estado reactivo de proformas para permitir aprobaciones y rechazos en vivo
  const [proformas, setProformas] = useState<Proforma[]>(MOCK_PROFORMAS);
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(new Set());

  // Modal para Devolver / Rechazar proforma con motivo
  const [rejectingProforma, setRejectingProforma] = useState<Proforma | null>(null);
  const [rejectionReason, setRejectionReason] = useState('Tarifa');
  const [rejectionObservations, setRejectionObservations] = useState('');

  // Modal para Doble Validación de Aprobación (Aceptar Proforma)
  const [approvingProforma, setApprovingProforma] = useState<Proforma | null>(null);
  const [jefaturaAutoriza, setJefaturaAutoriza] = useState('');
  const [evidenciaFile, setEvidenciaFile] = useState<File | null>(null);

  // Modal para Comparador de Versiones (Diff)
  const [comparingProforma, setComparingProforma] = useState<Proforma | null>(null);

  // Modal para Castigar OF (Pendientes por Facturar)
  const [punishingProforma, setPunishingProforma] = useState<Proforma | null>(null);
  const [castigoEvidenciaFile, setCastigoEvidenciaFile] = useState<File | null>(null);
  const [castigoEvidenciaPreviewUrl, setCastigoEvidenciaPreviewUrl] = useState<string | null>(null);

  // Modal para Ver Evidencia de Rechazo Adjunta
  const [previewEvidencia, setPreviewEvidencia] = useState<{
    proformaId: string;
    cliente: string;
    version: string;
    motivo: string;
    nombreArchivo: string;
    url?: string;
  } | null>(null);

  // Desplazamiento automático suave hacia la fila desplegada para evitar que quede cortada abajo
  const scrollToExpandedRow = (id: string) => {
    setTimeout(() => {
      const expEl = document.getElementById(`expanded-row-${id}`);
      const parentEl = document.getElementById(`row-${id}`);
      if (!expEl) return;

      const expRect = expEl.getBoundingClientRect();
      const parentRect = parentEl ? parentEl.getBoundingClientRect() : expRect;
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const bottomPadding = 56; // Margen de separación para ver holgadamente todo el contenido
      const topbarMargin = 85;  // Margen superior para respetar barra de navegación

      if (parentRect.top < topbarMargin) {
        // Si la fila principal quedó oculta arriba
        const targetY = window.scrollY + parentRect.top - topbarMargin;
        window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
      } else if (expRect.bottom > viewportHeight - bottomPadding) {
        // Si el contenido desplegado queda cortado abajo de la pantalla
        const scrollNeeded = expRect.bottom - viewportHeight + bottomPadding;
        const newParentTop = parentRect.top - scrollNeeded;

        if (newParentTop >= topbarMargin) {
          // Ambos caben en el viewport: scrolleamos hacia abajo lo necesario
          window.scrollBy({ top: scrollNeeded, behavior: 'smooth' });
        } else {
          // Si el alto de la pantalla es menor a ambos juntos, alineamos la cabecera arriba
          const targetY = window.scrollY + parentRect.top - topbarMargin;
          window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
        }
      }
    }, 150);
  };

  const toggleRowExpanded = (id: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      const isOpening = !next.has(id);
      if (isOpening) {
        next.add(id);
        scrollToExpandedRow(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  // Handler: Aprobar / V°B° de Proforma
  const handleAprobarProforma = (proformaId: string) => {
    const target = proformas.find((p) => p.id === proformaId);
    if (!target) return;

    const nowStr = new Date().toLocaleString('es-CL');

    setProformas((prev) =>
      prev.map((p) => {
        if (p.id === proformaId) {
          const hist = p.historialVersiones || [];
          const updatedHist = hist.map((h, i) =>
            i === hist.length - 1
              ? {
                ...h,
                estadoSupervision: 'Autorizada' as const,
                aprobadoPorSupervisor: user?.name || 'Carlos Muñoz (Jefatura)',
                fechaSupervision: nowStr,
              }
              : h
          );

          return {
            ...p,
            estadoSupervision: 'Autorizada',
            estado: 'Pendiente',
            historialVersiones: updatedHist,
          };
        }
        return p;
      })
    );

    // Registrar en auditoría
    MOCK_AUDIT.unshift({
      id: `a-${Date.now()}`,
      ts: nowStr,
      fechaHora: nowStr,
      usuario: user?.name || 'Carlos Muñoz',
      rol: 'Jefatura',
      accion: 'Aprobación',
      recurso: proformaId,
      objetoAfectado: `${target.cliente} (${target.id})`,
      estadoAnterior: target.estadoSupervision || 'Pendiente_Autorizacion',
      estadoNuevo: 'Autorizada (V°B° Jefatura concedido)',
      version: target.versionActual || 'v2',
      motivoObservaciones: `V°B° concedido por ${user?.name || 'Carlos Muñoz'} desde Dashboard Comercial.`,
      ip: '10.0.2.12',
    });

    showToast(
      `Proforma ${proformaId} aprobada exitosamente. V°B° de jefatura concedido.`,
      'success',
      5500,
      'V°B° Jefatura Otorgado'
    );
  };

  // Handler: Confirmar Rechazo / Devolver con Motivo
  const handleConfirmRechazo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingProforma) return;

    const nowStr = new Date().toLocaleString('es-CL');
    const proformaId = rejectingProforma.id;
    const isTarifa = rejectionReason === 'Tarifa';
    const estadoSupervision = isTarifa ? ('Pendiente_Pricing' as const) : ('Devuelta_Analista' as const);
    const estadoProforma = isTarifa ? 'Pendiente de validación' : 'Rechazada v2';
    const estadoNuevo = isTarifa
      ? 'Derivada a Pricing (Rechazo por Tarifa)'
      : 'Devuelta a Analista con observaciones';

    setProformas((prev) =>
      prev.map((p) => {
        if (p.id === proformaId) {
          const hist = p.historialVersiones || [];
          const updatedHist = hist.map((h, i) =>
            i === hist.length - 1
              ? {
                ...h,
                estadoSupervision,
                motivo: rejectionReason,
                observaciones: rejectionObservations,
                fechaSupervision: nowStr,
                fechaRechazo: nowStr,
              }
              : h
          );

          return {
            ...p,
            estadoSupervision,
            estado: estadoProforma,
            fechaRechazo: nowStr,
            motivoRechazoPricing: isTarifa ? (rejectionObservations || 'Tarifa') : p.motivoRechazoPricing,
            observacionesPricing: isTarifa ? rejectionObservations : p.observacionesPricing,
            historialVersiones: updatedHist,
          };
        }
        return p;
      })
    );

    // Registrar en auditoría
    MOCK_AUDIT.unshift({
      id: `a-${Date.now()}`,
      ts: nowStr,
      fechaHora: nowStr,
      usuario: user?.name || 'Carlos Muñoz',
      rol: 'Jefatura',
      accion: 'Rechazo',
      recurso: proformaId,
      objetoAfectado: `${rejectingProforma.cliente} (${proformaId})`,
      estadoAnterior: rejectingProforma.estadoSupervision || 'Pendiente_Autorizacion',
      estadoNuevo,
      version: rejectingProforma.versionActual || 'v2',
      motivoObservaciones: `Motivo: ${rejectionReason}. Observaciones: ${rejectionObservations}`,
      ip: '10.0.2.12',
    });

    if (isTarifa) {
      showToast(
        `Proforma ${proformaId} rechazada por motivo Tarifa y derivada al área de Pricing.`,
        'warning',
        6000,
        'Proforma Derivada a Pricing'
      );
    } else {
      showToast(
        `Proforma ${proformaId} devuelta al analista (${rejectingProforma.ejecutivoNombre || 'Asignado'}) por inconsistencias en la validación para corrección.`,
        'warning',
        6000,
        'Proforma Devuelta con Observaciones'
      );
    }

    setRejectingProforma(null);
    setRejectionReason('Tarifa');
    setRejectionObservations('');
  };

  // Handler: Descargar Proforma
  const handleDescargarProforma = (p: Proforma) => {
    showToast(
      `Generando documento de proforma ${p.id} (${p.versionActual || 'v1'}). Descarga iniciada.`,
      'info',
      4000,
      'Descarga de Proforma'
    );
  };

  // Handler: Confirmar Castigar OF (marcar como No facturable)
  const handleConfirmCastigarOF = () => {
    if (!punishingProforma) return;
    const proformaId = punishingProforma.id;
    const nowStr = new Date().toLocaleString('es-CL');
    const evidenciaNombre = castigoEvidenciaFile?.name;
    const evidenciaUrl = castigoEvidenciaPreviewUrl || undefined;

    setProformas((prev) =>
      prev.map((p) =>
        p.id === proformaId
          ? {
              ...p,
              castigada: true,
              estadoFacturacion: 'No facturable',
              fechaCastigo: nowStr,
              usuarioCastigo: user?.name || 'Carlos Muñoz (Jefatura)',
              evidenciaCastigoNombre: evidenciaNombre,
              evidenciaCastigoUrl: evidenciaUrl,
            }
          : p
      )
    );

    MOCK_AUDIT.unshift({
      id: `a-${Date.now()}`,
      ts: nowStr,
      fechaHora: nowStr,
      usuario: user?.name || 'Carlos Muñoz',
      rol: 'Jefatura',
      accion: 'Cambio de Estado',
      recurso: proformaId,
      objetoAfectado: `${punishingProforma.cliente} (${proformaId})`,
      estadoAnterior: 'Pendiente por facturar',
      estadoNuevo: 'No facturable',
      version: punishingProforma.versionActual || 'v1',
      motivoObservaciones: evidenciaNombre
        ? `OF castigada por Jefatura (No facturable). Respaldo adjunto: ${evidenciaNombre}.`
        : 'OF castigada por Jefatura (No facturable). Sin respaldo adjunto.',
      ip: '10.0.2.12',
    });

    showToast(
      `La OF ${proformaId} fue castigada y marcada con estado interno "No facturable".`,
      'warning',
      5000,
      'OF Castigada (No facturable)'
    );

    setPunishingProforma(null);
    setCastigoEvidenciaFile(null);
    setCastigoEvidenciaPreviewUrl(null);
  };

  // Handler: Exportar Proformas a PDF
  const handleExportarProformasPDF = (
    proformasToExport: Proforma[],
    tableTitle: string,
    filenamePrefix: string
  ) => {
    const fechaHora = new Date().toLocaleString('es-CL');
    const filename = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.pdf`;

    const isPendientesFacturar = filenamePrefix.includes('pendientes_facturar');
    const columns = isPendientesFacturar
      ? [
        { header: 'Nombre del Cliente', key: 'cliente', width: 2.5 },
        { header: 'RUT', key: 'rut', width: 1.3 },
        { header: 'Tipo de servicio', key: 'tipoServicio', width: 1.6, align: 'center' as const },
        { header: 'Monto', key: 'montoFormatted', width: 1.5, align: 'right' as const },
        { header: 'Observación', key: 'observacion', width: 3.2 },
        { header: 'Periodo de entrega', key: 'periodoOF', width: 2.3, align: 'center' as const },
      ]
      : [
        { header: 'ID Proforma', key: 'id', width: 1.3 },
        { header: 'Cliente / Razón Social', key: 'cliente', width: 2.5 },
        { header: 'RUT', key: 'rut', width: 1.3 },
        { header: 'Analista Responsable', key: 'ejecutivoNombre', width: 1.8 },
        { header: 'Monto', key: 'montoFormatted', width: 1.4, align: 'right' as const },
        { header: 'Versión', key: 'versionActual', width: 0.9, align: 'center' as const },
        { header: 'Supervisión V°B°', key: 'estadoSupervision', width: 1.6, align: 'center' as const },
        { header: 'Estado Comercial', key: 'estado', width: 1.8 },
        { header: 'Fecha Emisión', key: 'fecha', width: 1.6 },
      ];

    const ok = exportTableToPDF({
      filename,
      title: tableTitle,
      subtitle: 'Starken Facturación Especial • Dashboard y KPIs de Jefatura',
      metadata: [
        { label: 'Fecha emisión', value: fechaHora },
        { label: 'Usuario', value: user?.name || 'Carlos Muñoz (Jefatura)' },
        { label: 'Total registros', value: `${proformasToExport.length} proformas` },
        { label: 'Período', value: filters.periodo ? filters.periodo.toUpperCase() : 'TODOS' },
        {
          label: 'Estado(s)',
          value: Array.isArray(filters.estadoProforma)
            ? (filters.estadoProforma.filter((e) => e !== 'todos' && e !== '').join(', ') || 'TODOS')
            : filters.estadoProforma && filters.estadoProforma !== 'todos'
              ? filters.estadoProforma
              : 'TODOS',
        },
      ],
      columns,
      data: proformasToExport.map((p) => ({
        id: p.id,
        cliente: p.cliente,
        rut: p.rut,
        ejecutivoNombre: p.ejecutivoNombre || 'Ana Valenzuela',
        montoFormatted: p.montoFormatted || formatCurrency(p.monto),
        versionActual: (p.versionActual || 'v1').toUpperCase(),
        estadoSupervision: p.estadoSupervision === 'Pendiente_Autorizacion' ? 'Pendiente V°B°' : p.estadoSupervision || 'Al día',
        estado: p.estado,
        fecha: p.fecha,
        tipoServicio: p.tipoServicio || 'Otro',
        observacion: p.observacionFacturacion || p.motivoRechazoPrincipal || 'OF entregada conforme a finanzas; en espera de emisión de factura en SAP.',
        periodoOF: `${p.periodoEntregaOF || 'Agosto 2026 (Quincena 1)'} - ${getSemaforoPeriodoEntrega(p).pdfEstado}`,
      })),
    });

    if (ok) {
      showToast(
        `Documento PDF generado y descargado exitosamente (${proformasToExport.length} registros).`,
        'success',
        4000,
        'Descarga de Tabla en PDF'
      );
    }
  };

  // Handler: Exportar KPIs de Analistas a PDF
  const handleExportarAnalistasPDF = () => {
    const fechaHora = new Date().toLocaleString('es-CL');
    const filename = `KPIs_Analistas_Starken_${new Date().toISOString().slice(0, 10)}.pdf`;

    const ok = exportTableToPDF({
      filename,
      title: 'Desempeño Individual de Analistas de Facturación',
      subtitle: 'Starken Facturación Especial • Métricas de Eficiencia, Calidad y Carga',
      metadata: [
        { label: 'Fecha emisión', value: fechaHora },
        { label: 'Usuario', value: user?.name || 'Carlos Muñoz (Jefatura)' },
        { label: 'Total analistas', value: `${filteredEjecutivosData.length}` },
        { label: 'Período', value: filters.periodo ? filters.periodo.toUpperCase() : 'TODOS' },
      ],
      columns: [
        { header: 'Analista', key: 'nombre', width: 2.2 },
        { header: 'Cartera Clientes', key: 'clientesCount', width: 1.3, align: 'center' },
        { header: 'Total PF', key: 'proformasTotales', width: 1.1, align: 'center' },
        { header: 'Aprobadas', key: 'proformasAprobadas', width: 1.1, align: 'center' },
        { header: 'Rechazadas', key: 'proformasRechazadas', width: 1.1, align: 'center' },
        { header: 'Pendientes', key: 'proformasPendientes', width: 1.1, align: 'center' },
        { header: 'Expiradas', key: 'proformasExpiradas', width: 1.1, align: 'center' },
        { header: '% Aprob.', key: 'tasaAprobacion', width: 1.1, align: 'center' },
        { header: '% Rech.', key: 'tasaRechazo', width: 1.1, align: 'center' },
        { header: 'T. Gen.', key: 'tiempoGen', width: 1.0, align: 'center' },
        { header: 'T. Aprob.', key: 'tiempoAprob', width: 1.0, align: 'center' },
        { header: 'Vers. Prom.', key: 'promVers', width: 1.1, align: 'center' },
        { header: 'Reprocesos', key: 'reprocesos', width: 1.1, align: 'center' },
      ],
      data: filteredEjecutivosData.map((exe) => ({
        nombre: exe.nombre,
        clientesCount: exe.clientesAsignadosCount,
        proformasTotales: exe.proformasTotales,
        proformasAprobadas: exe.proformasAprobadas,
        proformasRechazadas: exe.proformasRechazadas,
        proformasPendientes: exe.proformasPendientes,
        proformasExpiradas: exe.proformasExpiradas,
        tasaAprobacion: `${exe.tasaAprobacion}%`,
        tasaRechazo: `${exe.tasaRechazo}%`,
        tiempoGen: `${exe.tiempoPromedioGeneracionDias}d`,
        tiempoAprob: `${exe.tiempoPromedioAprobacionDias}d`,
        promVers: `${exe.promedioVersiones}v`,
        reprocesos: exe.cantidadReprocesos,
      })),
    });

    if (ok) {
      showToast(
        `Documento PDF de KPIs de analistas generado exitosamente.`,
        'success',
        4000,
        'Descarga de Tabla en PDF'
      );
    }
  };

  // Handler: Exportar KPIs de Clientes a PDF
  const handleExportarClientesPDF = () => {
    const fechaHora = new Date().toLocaleString('es-CL');
    const filename = `KPIs_Clientes_Starken_${new Date().toISOString().slice(0, 10)}.pdf`;

    const ok = exportTableToPDF({
      filename,
      title: 'Comportamiento y Complejidad por Cliente',
      subtitle: 'Starken Facturación Especial • Detección de Desviaciones y Reprocesos',
      metadata: [
        { label: 'Fecha emisión', value: fechaHora },
        { label: 'Usuario', value: user?.name || 'Carlos Muñoz (Jefatura)' },
        { label: 'Total clientes', value: `${filteredClientesData.length}` },
        { label: 'Período', value: filters.periodo ? filters.periodo.toUpperCase() : 'TODOS' },
      ],
      columns: [
        { header: 'Cliente / Razón Social', key: 'razonSocial', width: 2.8 },
        { header: 'RUT', key: 'rut', width: 1.4 },
        { header: 'Analista Asignado', key: 'analista', width: 1.8 },
        { header: 'Total PF', key: 'proformasTotales', width: 1.0, align: 'center' },
        { header: 'Aprob.', key: 'proformasAprobadas', width: 1.0, align: 'center' },
        { header: 'Rech.', key: 'proformasRechazadas', width: 1.0, align: 'center' },
        { header: '% Aprob.', key: 'tasaAprobacion', width: 1.1, align: 'center' },
        { header: 'Vers. Prom.', key: 'promedioVersiones', width: 1.1, align: 'center' },
        { header: 'Reprocesos', key: 'cantidadReprocesos', width: 1.1, align: 'center' },
        { header: 'T. Aprob.', key: 'tiempoAprob', width: 1.1, align: 'center' },
        { header: 'Estado', key: 'estadoRiesgo', width: 1.4, align: 'center' },
      ],
      data: filteredClientesData.map((c) => ({
        razonSocial: c.razonSocial,
        rut: c.rut,
        analista: c.ejecutivoNombre || 'Ana Valenzuela',
        proformasTotales: c.kpis?.proformasTotales || 0,
        proformasAprobadas: c.kpis?.proformasAprobadas || 0,
        proformasRechazadas: c.kpis?.proformasRechazadas || 0,
        tasaAprobacion: `${c.kpis?.tasaAprobacion || 0}%`,
        promedioVersiones: `${c.kpis?.promedioVersiones || 1}v`,
        cantidadReprocesos: c.kpis?.cantidadReprocesos || 0,
        tiempoAprob: `${c.kpis?.tiempoPromedioAprobacionDias || 0}d`,
        estadoRiesgo: c.estado || 'Activo',
      })),
    });

    if (ok) {
      showToast(
        `Documento PDF de KPIs por cliente generado exitosamente.`,
        'success',
        4000,
        'Descarga de Tabla en PDF'
      );
    }
  };

  // Renderizador de fila expandible (acordeón bajo la misma fila)
  const renderExpandedDetails = (
    p: Proforma,
    colSpan: number,
    options?: { showObservacionFacturacion?: boolean }
  ) => {
    const isV2OrMore = (p.historialVersiones?.length || 1) >= 2 || p.versionActual === 'v2' || p.versionActual === 'v3';
    const prevVersion = p.historialVersiones?.[0];
    const isPendingVb = p.estadoSupervision === 'Pendiente_Autorizacion' || p.estado === 'Pendiente de validación';
    const docEvidenciaNombre = p.respaldoCorreo || (prevVersion?.respaldoCorreoUrl ? prevVersion.respaldoCorreoUrl.split('/').pop() : null);

    return (
      <tr
        key={`${p.id}-expanded`}
        id={`expanded-row-${p.id}`}
        className="bg-purple-50/90 dark:bg-purple-950/45 transition-colors"
      >
        <td
          colSpan={colSpan}
          className="py-4 px-4 sm:px-6 border-b-2 border-b-purple-400 dark:border-b-purple-500 border-l-4 border-l-purple-600 border-r-2 border-r-purple-300 dark:border-r-purple-700/50 shadow-inner"
        >
          <div className="space-y-3.5 max-w-6xl animate-in fade-in slide-in-from-top-1 duration-150 p-4 bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200/90 dark:border-purple-800/60 shadow-xs">
            {/* Barra Superior del Desplegable (Detalle / Estado) */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white/90 dark:bg-slate-900/90 rounded-xl border border-purple-100 dark:border-white/10 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                  Información y detalle de {p.id}:
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 uppercase">
                  {p.versionActual || 'v1'}
                </span>
                {isPendingVb ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 animate-pulse">
                    ⚡ Requiere V°B°
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.estado.includes('Aprobada') || p.estado === 'Facturado'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-300'
                    }`}>
                    {p.estado}
                  </span>
                )}
                {p.castigada && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 shadow-2xs">
                    <Ban className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                    <span>{p.estadoFacturacion || 'No facturable'}</span>
                  </span>
                )}
              </div>
              {p.castigada && p.fechaCastigo && (
                <span className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold">
                  Castigada el {p.fechaCastigo} · {p.usuarioCastigo || 'Jefatura'}
                </span>
              )}
            </div>

            {/* Observación de facturación (desplegada desde la tabla de Pendientes por facturar) */}
            {options?.showObservacionFacturacion && (
              <div className="p-3 bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900 dark:text-sky-300">
                  <AlertCircle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Observación:</span>
                </div>
                <p className="text-xs text-sky-900/90 dark:text-sky-200/90 leading-relaxed pl-5">
                  {p.observacionFacturacion ||
                    p.motivoRechazoPrincipal ||
                    'OF entregada conforme a finanzas; en espera de emisión de factura en SAP.'}
                </p>
              </div>
            )}

            {/* Respaldo de castigo de OF (si fue castigada y se adjuntó imagen de respaldo) */}
            {p.castigada && p.evidenciaCastigoNombre && (
              <div className="p-3 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/50 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 block">
                      Respaldo de castigo OF (No facturable)
                    </span>
                    <span className="font-bold text-gray-900 dark:text-gray-100 truncate block">
                      {p.evidenciaCastigoNombre}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewEvidencia({
                      proformaId: p.id,
                      cliente: p.cliente,
                      version: (p.versionActual || 'v1').toUpperCase(),
                      motivo: 'OF castigada por Jefatura — Estado interno: No facturable',
                      nombreArchivo: p.evidenciaCastigoNombre || 'respaldo_castigo.png',
                      url: p.evidenciaCastigoUrl,
                    })
                  }
                  className="px-3 py-1.5 bg-rose-100 hover:bg-rose-600 text-rose-700 hover:text-white dark:bg-rose-950/60 dark:hover:bg-rose-600 dark:text-rose-300 dark:hover:text-white border border-rose-200 hover:border-rose-600 dark:border-rose-800/60 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Ver respaldo</span>
                </button>
              </div>
            )}

            {/* Alertas y Observaciones de Elaboración */}
            {p.alertasElaboracion && p.alertasElaboracion.length > 0 ? (
              <div className="p-3 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Alertas y Observaciones de Elaboración:</span>
                </div>
                <div className="space-y-0.5 pl-5">
                  {p.alertasElaboracion.map((alerta, idx) => (
                    <p key={idx} className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed">
                      • {alerta}
                    </p>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-2.5 bg-gray-50/80 dark:bg-slate-800/40 border border-gray-200/60 dark:border-white/5 rounded-xl text-xs flex items-center gap-2 text-gray-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Sin alertas operacionales registradas para esta versión.</span>
              </div>
            )}

            {/* Motivo de Rechazo en Versión 1 (Cliente) */}
            {(isV2OrMore || Boolean(p.motivoRechazoPrincipal)) && (
              <div className="p-3 bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 rounded-xl text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>MOTIVO RECHAZO EN VERSIÓN 1 (CLIENTE):</span>
                  </span>
                  <span className="text-[10px] font-mono text-gray-500 dark:text-gray-400">
                    Monto anterior:{' '}
                    <strong className="text-gray-700 dark:text-gray-300">
                      {formatCurrency(prevVersion?.monto || (p.monto ? p.monto * 1.05 : 6800000))}
                    </strong>
                  </span>
                </div>
                <p className="text-[11px] text-gray-700 dark:text-gray-300 italic pl-5 bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-purple-100/60 dark:border-white/5">
                  &quot;{prevVersion?.motivo || p.motivoRechazoPrincipal || 'Diferencia en medidas / medidas de SKUs volumétricos'}&quot;
                </p>

                {/* Evidencia adjunta de rechazo (si existe archivo adjunto) */}
                {docEvidenciaNombre && (
                  <div className="pt-2 border-t border-purple-100/80 dark:border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider">
                      <span className="flex items-center gap-1.5">
                        <Paperclip className="w-3 h-3 text-purple-600 dark:text-purple-400 shrink-0" />
                        <span>Evidencia adjunta del rechazo:</span>
                      </span>
                      <span className="text-purple-700 dark:text-purple-300 font-semibold bg-purple-100 dark:bg-purple-900/50 px-2 py-0.5 rounded-full text-micro">
                        1 documento adjunto
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="flex-1 flex items-center gap-2.5 px-3 py-2 bg-white dark:bg-slate-900/90 border border-purple-200 dark:border-purple-800/60 rounded-xl text-xs shadow-2xs">
                        <div className="w-6 h-6 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                          <FileText className="w-3.5 h-3.5" />
                        </div>
                        <div className="truncate min-w-0 flex-1">
                          <span className="font-bold text-gray-900 dark:text-gray-100 truncate block">
                            {docEvidenciaNombre}
                          </span>
                          <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono block">
                            Documento de respaldo • Adjunto por cliente
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewEvidencia({
                              proformaId: p.id,
                              cliente: p.cliente,
                              version: prevVersion?.version?.toUpperCase() || 'V1',
                              motivo: prevVersion?.motivo || p.motivoRechazoPrincipal || 'Diferencia en medidas / medidas de SKUs volumétricos',
                              nombreArchivo: docEvidenciaNombre,
                            })
                          }
                          className="px-3 py-2 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-xl text-micro font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 group"
                          title="Previsualizar documento de respaldo adjunto"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver evidencia</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            showToast(
                              `Descargando documento de respaldo: ${docEvidenciaNombre}`,
                              'info',
                              3500,
                              'Descarga de Evidencia'
                            )
                          }
                          className="p-2 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
                          title="Descargar documento de respaldo"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Fila del final con 3 bloques: Tipo de Acuerdo, Cuenta Corriente y Estado de Supervisión */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-white/5 shadow-2xs">
                <span className="text-[10px] text-gray-500 dark:text-gray-400 block uppercase font-bold tracking-wider">
                  TIPO DE ACUERDO:
                </span>
                <strong className="text-gray-900 dark:text-white text-xs mt-0.5 block">
                  {p.tipoAcuerdo || 'Tarifa diferenciada por SKU'}
                </strong>
              </div>

              <div className="p-3 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-white/5 shadow-2xs">
                <span className="text-[10px] text-gray-500 dark:text-gray-400 block uppercase font-bold tracking-wider">
                  CUENTA CORRIENTE:
                </span>
                <span className="text-gray-900 dark:text-white font-mono font-bold text-xs mt-0.5 block">
                  {p.cuentaCorrienteNombre || p.cuentaCorrienteId || '00-128-49921 (Banco de Chile)'}
                </span>
              </div>

              <div className="p-3 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-white/5 shadow-2xs">
                <span className="text-[10px] text-gray-500 dark:text-gray-400 block uppercase font-bold tracking-wider">
                  ESTADO DE SUPERVISIÓN:
                </span>
                <span className="font-extrabold text-xs mt-0.5 block text-purple-700 dark:text-purple-300">
                  {p.estadoSupervision === 'Autorizada'
                    ? 'Autorizada / V°B° Otorgado'
                    : p.estadoSupervision === 'Devuelta_Analista'
                      ? 'Devuelta a Analista'
                      : 'Pendiente de Autorización / V°B°'}
                </span>
              </div>
            </div>
          </div>
        </td>
      </tr>
    );
  };

  // Filtros del Dashboard (Punto 10 Requerimiento Jira)
  const [filters, setFilters] = useState<DashboardFiltersState>({
    periodo: 'mes',
    ejecutivoId: 'todos',
    clienteId: 'todos',
    rut: '',
    cuentaCorriente: '',
    estadoProforma: [],
    version: 'todos',
    resultadoAprobacion: 'todos',
    motivoRechazo: 'todos',
  });

  const [searchTerm, setSearchTerm] = useState('');

  // Cantidad de filtros activos según la pestaña actual
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.periodo !== 'mes') count++;
    if (activeTab === 'comercial' || activeTab === 'ejecutivos' || activeTab === 'analistas') {
      if (filters.ejecutivoId !== 'todos') count++;
    }
    if (filters.clienteId && filters.clienteId !== 'todos') count++;
    if (activeTab === 'comercial') {
      const hasEstado = Array.isArray(filters.estadoProforma)
        ? filters.estadoProforma.filter((e) => e !== 'todos' && e !== '').length > 0
        : filters.estadoProforma && filters.estadoProforma !== 'todos';
      if (hasEstado) count++;
      if (filters.version !== 'todos') count++;
      if (filters.motivoRechazo !== 'todos') count++;
      if (searchTerm.trim() !== '') count++;
    }
    return count;
  }, [filters, searchTerm, activeTab]);

  // Proformas base filtradas por el período seleccionado en el selector superior
  const periodoFilteredProformas = useMemo(() => {
    switch (filters.periodo) {
      case 'hoy':
        // Proformas de la jornada actual (3 proformas)
        return proformas.filter((p) => p.id === 'PF-2026-0208' || p.id === 'PF-2026-0210' || p.id === 'PF-2025-0141');
      case 'semana':
        // Proformas de la semana en curso (5 proformas)
        return proformas.filter(
          (p) =>
            p.id === 'PF-2026-0208' ||
            p.id === 'PF-2026-0210' ||
            p.id === 'PF-2026-0204' ||
            p.id === 'PF-2025-0141' ||
            p.id === 'PF-2025-0140'
        );
      case 'mes':
        // Proformas del mes actual / Septiembre 2026 (8 proformas)
        return proformas.filter(
          (p) =>
            p.id === 'PF-2026-0208' ||
            p.id === 'PF-2026-0210' ||
            p.id === 'PF-2026-0204' ||
            p.id === 'PF-2025-0141' ||
            p.id === 'PF-2025-0140' ||
            p.id === 'PF-2025-0143' ||
            p.id === 'PF-2025-0142' ||
            p.id === 'PF-2025-0139'
        );
      case 'trimestre':
        // Proformas del Q3 (8 proformas)
        return proformas.filter(
          (p) =>
            p.id === 'PF-2026-0208' ||
            p.id === 'PF-2026-0210' ||
            p.id === 'PF-2026-0204' ||
            p.id === 'PF-2025-0141' ||
            p.id === 'PF-2025-0140' ||
            p.id === 'PF-2025-0143' ||
            p.id === 'PF-2025-0142' ||
            p.id === 'PF-2025-0139'
        );
      case 'ano':
      case 'todos':
      default:
        // Todo el año 2026 o historial completo (8 proformas)
        return proformas;
    }
  }, [filters.periodo, proformas]);

  // Proformas filtradas específicamente por la card de KPI seleccionada
  const kpiFilteredProformas = useMemo(() => {
    if (kpiFilter === 'todos') return [];
    return periodoFilteredProformas.filter((p) => {
      if (kpiFilter === 'aprobadas') {
        return p.estado.includes('Aprobada') || p.estado === 'Facturado';
      }
      if (kpiFilter === 'revision') {
        return p.estado === 'Pendiente de validación' || p.estadoSupervision === 'Pendiente_Autorizacion';
      }
      if (kpiFilter === 'rechazadas') {
        return p.estado.includes('Rechazada') || p.estado === 'Derivada a KAM';
      }
      if (kpiFilter === 'facturadas') {
        return p.estado === 'Facturado';
      }
      if (kpiFilter === 'pendientes_facturar') {
        const isPendiente = p.pendienteFacturacion === true || p.estado === 'Aprobada por Cliente';
        if (!isPendiente) return false;
        if (tipoServicioFilter !== 'todos') {
          return (p.tipoServicio || 'Otro') === tipoServicioFilter;
        }
        return true;
      }
      return true;
    });
  }, [kpiFilter, periodoFilteredProformas, tipoServicioFilter]);

  // Proformas filtradas dinámicamente por la barra de filtros y búsqueda
  const dynamicFilteredProformas = useMemo(() => {
    return periodoFilteredProformas.filter((p) => {
      if (filters.ejecutivoId !== 'todos' && p.ejecutivoId !== filters.ejecutivoId) return false;
      if (Array.isArray(filters.estadoProforma)) {
        const activeEstados = filters.estadoProforma.filter((e) => e !== 'todos' && e !== '');
        if (activeEstados.length > 0 && !activeEstados.includes(p.estado)) return false;
      } else if (filters.estadoProforma && filters.estadoProforma !== 'todos') {
        if (p.estado !== filters.estadoProforma) return false;
      }
      if (filters.version !== 'todos' && p.versionActual !== filters.version) return false;
      if (filters.motivoRechazo !== 'todos') {
        if (filters.motivoRechazo === 'Diferencia en medidas / medidas de SKUs' || filters.motivoRechazo === 'Diferencia en medidas') {
          if (!p.motivoRechazoPrincipal?.toLowerCase().includes('medida')) return false;
        } else if (p.motivoRechazoPrincipal !== filters.motivoRechazo) {
          return false;
        }
      }

      if (filters.resultadoAprobacion !== 'todos') {
        if (filters.resultadoAprobacion === 'Aprobada' && !p.estado.includes('Aprobada') && p.estado !== 'Facturado') {
          return false;
        }
        if (filters.resultadoAprobacion === 'Rechazada' && !p.estado.includes('Rechazada')) {
          return false;
        }
      }

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchId = p.id.toLowerCase().includes(term);
        const matchCliente = p.cliente.toLowerCase().includes(term);
        const matchRut = p.rut.toLowerCase().includes(term);
        const matchEjecutivo = p.ejecutivoNombre?.toLowerCase().includes(term);
        return matchId || matchCliente || matchRut || matchEjecutivo;
      }

      return true;
    });
  }, [filters, searchTerm, periodoFilteredProformas]);

  // KPIs Globales Comerciales Calculados Dinámicamente según el Período
  const kpisComerciales = useMemo(() => {
    const list = periodoFilteredProformas;
    const total = list.length || 1;
    const aprobadas = list.filter((p) => p.estado.includes('Aprobada') || p.estado === 'Facturado').length;
    const rechazadas = list.filter((p) => p.estado.includes('Rechazada') || p.estado === 'Derivada a KAM').length;
    const pendientes = list.filter((p) => p.estado === 'Pendiente' || p.estado === 'Pendiente de validación').length;
    const enRevision = list.filter((p) => p.estado === 'Pendiente de validación' || p.estadoSupervision === 'Pendiente_Autorizacion').length;
    const facturadas = list.filter((p) => p.estado === 'Facturado').length;
    const pendientesFacturarList = list.filter(
      (p) => p.pendienteFacturacion === true || p.estado === 'Aprobada por Cliente'
    );
    const pendientesFacturar = pendientesFacturarList.length;
    const montoPendientesFacturar = pendientesFacturarList.reduce((acc, curr) => acc + curr.monto, 0);

    const montoTotal = list.reduce((acc, curr) => acc + curr.monto, 0);
    const tasaAprobacion = ((aprobadas / total) * 100).toFixed(1);
    const tasaRechazo = ((rechazadas / total) * 100).toFixed(1);

    // Métricas de tiempo y versiones ajustadas al horizonte temporal
    const tiempoGen =
      filters.periodo === 'hoy'
        ? '0.8'
        : filters.periodo === 'semana'
          ? '1.2'
          : filters.periodo === 'mes'
            ? '1.4'
            : '1.6';

    const tiempoAprob =
      filters.periodo === 'hoy'
        ? '1.1'
        : filters.periodo === 'semana'
          ? '1.8'
          : filters.periodo === 'mes'
            ? '2.2'
            : filters.periodo === 'trimestre'
              ? '2.4'
              : '2.5';

    const promedioVers =
      filters.periodo === 'hoy'
        ? '1.1 v'
        : filters.periodo === 'semana'
          ? '1.2 v'
          : filters.periodo === 'mes'
            ? '1.3 v'
            : '1.4 v';

    return {
      total: list.length,
      montoTotal,
      aprobadas,
      rechazadas,
      pendientes,
      enRevision,
      facturadas,
      pendientesFacturar,
      montoPendientesFacturar,
      tasaAprobacion,
      tasaRechazo,
      tiempoPromedioGeneracion: `${tiempoGen} días`,
      tiempoPromedioGeneracionRaw: tiempoGen,
      tiempoPromedioAprobacion: `${tiempoAprob} días`,
      tiempoPromedioAprobacionRaw: tiempoAprob,
      promedioVersiones: promedioVers,
    };
  }, [periodoFilteredProformas, filters.periodo]);

  // Datos dinámicos de Ejecutivos según el Período seleccionado
  const ejecutivosData = useMemo(() => {
    return MOCK_EXECUTIVES.map((exe) => {
      switch (filters.periodo) {
        case 'hoy': {
          const factor = 0.05;
          const total = Math.max(1, Math.round(exe.proformasTotales * factor));
          const aprobadas = exe.id === 'exe-4' ? 0 : Math.max(0, Math.min(total, Math.round(exe.proformasAprobadas * factor)));
          const rechazadas = exe.id === 'exe-4' ? 1 : 0;
          const pendientes = Math.max(0, total - aprobadas - rechazadas);
          const convertidas = aprobadas;
          const tasaAprob = total > 0 ? Number(((aprobadas / total) * 100).toFixed(1)) : 0;
          const tasaRech = total > 0 ? Number(((rechazadas / total) * 100).toFixed(1)) : 0;
          return {
            ...exe,
            proformasTotales: total,
            proformasAprobadas: aprobadas,
            proformasRechazadas: rechazadas,
            proformasPendientes: pendientes,
            proformasExpiradas: 0,
            proformasConvertidas: convertidas,
            tasaAprobacion: tasaAprob,
            tasaRechazo: tasaRech,
            tiempoPromedioGeneracionDias: Number((exe.tiempoPromedioGeneracionDias * 0.7).toFixed(1)),
            tiempoPromedioAprobacionDias: Number((exe.tiempoPromedioAprobacionDias * 0.7).toFixed(1)),
            promedioVersiones: 1.1,
            cantidadReprocesos: exe.id === 'exe-4' || exe.id === 'exe-1' ? 1 : 0,
          };
        }
        case 'semana': {
          const factor = 0.22;
          const total = Math.max(2, Math.round(exe.proformasTotales * factor));
          const aprobadas = Math.round(exe.proformasAprobadas * factor);
          const rechazadas = Math.max(0, Math.round(exe.proformasRechazadas * factor));
          const pendientes = Math.max(0, total - aprobadas - rechazadas);
          const convertidas = Math.max(0, Math.round(exe.proformasConvertidas * factor));
          const tasaAprob = total > 0 ? Number(((aprobadas / total) * 100).toFixed(1)) : 0;
          const tasaRech = total > 0 ? Number(((rechazadas / total) * 100).toFixed(1)) : 0;
          return {
            ...exe,
            proformasTotales: total,
            proformasAprobadas: aprobadas,
            proformasRechazadas: rechazadas,
            proformasPendientes: pendientes,
            proformasExpiradas: Math.min(1, Math.round(exe.proformasExpiradas * factor)),
            proformasConvertidas: convertidas,
            tasaAprobacion: tasaAprob,
            tasaRechazo: tasaRech,
            tiempoPromedioGeneracionDias: Number((exe.tiempoPromedioGeneracionDias * 0.85).toFixed(1)),
            tiempoPromedioAprobacionDias: Number((exe.tiempoPromedioAprobacionDias * 0.85).toFixed(1)),
            promedioVersiones: Number((exe.promedioVersiones * 0.95).toFixed(1)),
            cantidadReprocesos: Math.max(1, Math.round(exe.cantidadReprocesos * factor)),
          };
        }
        case 'mes': {
          const factor = 0.52;
          const total = Math.max(5, Math.round(exe.proformasTotales * factor));
          const aprobadas = Math.round(exe.proformasAprobadas * factor);
          const rechazadas = Math.round(exe.proformasRechazadas * factor);
          const pendientes = Math.max(1, total - aprobadas - rechazadas);
          const convertidas = Math.round(exe.proformasConvertidas * factor);
          const tasaAprob = total > 0 ? Number(((aprobadas / total) * 100).toFixed(1)) : 0;
          const tasaRech = total > 0 ? Number(((rechazadas / total) * 100).toFixed(1)) : 0;
          return {
            ...exe,
            proformasTotales: total,
            proformasAprobadas: aprobadas,
            proformasRechazadas: rechazadas,
            proformasPendientes: pendientes,
            proformasExpiradas: Math.round(exe.proformasExpiradas * factor),
            proformasConvertidas: convertidas,
            tasaAprobacion: tasaAprob,
            tasaRechazo: tasaRech,
            tiempoPromedioGeneracionDias: exe.tiempoPromedioGeneracionDias,
            tiempoPromedioAprobacionDias: exe.tiempoPromedioAprobacionDias,
            promedioVersiones: exe.promedioVersiones,
            cantidadReprocesos: Math.max(1, Math.round(exe.cantidadReprocesos * factor)),
          };
        }
        case 'trimestre': {
          const factor = 0.82;
          const total = Math.round(exe.proformasTotales * factor);
          const aprobadas = Math.round(exe.proformasAprobadas * factor);
          const rechazadas = Math.round(exe.proformasRechazadas * factor);
          const pendientes = Math.max(1, total - aprobadas - rechazadas);
          const convertidas = Math.round(exe.proformasConvertidas * factor);
          const tasaAprob = total > 0 ? Number(((aprobadas / total) * 100).toFixed(1)) : 0;
          const tasaRech = total > 0 ? Number(((rechazadas / total) * 100).toFixed(1)) : 0;
          return {
            ...exe,
            proformasTotales: total,
            proformasAprobadas: aprobadas,
            proformasRechazadas: rechazadas,
            proformasPendientes: pendientes,
            proformasExpiradas: Math.round(exe.proformasExpiradas * factor),
            proformasConvertidas: convertidas,
            tasaAprobacion: tasaAprob,
            tasaRechazo: tasaRech,
            tiempoPromedioGeneracionDias: exe.tiempoPromedioGeneracionDias,
            tiempoPromedioAprobacionDias: exe.tiempoPromedioAprobacionDias,
            promedioVersiones: exe.promedioVersiones,
            cantidadReprocesos: Math.round(exe.cantidadReprocesos * factor),
          };
        }
        case 'ano':
        case 'todos':
        default:
          return exe;
      }
    });
  }, [filters.periodo]);

  // Datos filtrados de Ejecutivos según el Período, Ejecutivo y Cliente seleccionados
  const filteredEjecutivosData = useMemo(() => {
    return ejecutivosData.filter((exe) => {
      // Filtro por ejecutivo
      if (filters.ejecutivoId !== 'todos' && exe.id !== filters.ejecutivoId) {
        return false;
      }
      // Filtro por cliente: se muestra si el ejecutivo atiende al cliente seleccionado
      if (filters.clienteId && filters.clienteId !== 'todos') {
        const client = MOCK_CLIENTS.find((c) => c.id === filters.clienteId);
        if (client && client.ejecutivoId !== exe.id) {
          return false;
        }
      }
      return true;
    });
  }, [ejecutivosData, filters.ejecutivoId, filters.clienteId]);

  // Datos dinámicos de Clientes según el Período seleccionado
  const clientesData = useMemo(() => {
    return MOCK_CLIENTS.map((client) => {
      switch (filters.periodo) {
        case 'hoy': {
          const isClientActiveToday = client.id === 'cli-1' || client.id === 'cli-2' || client.id === 'cli-4';
          const total = isClientActiveToday ? 1 : 0;
          const aprobadas = client.id === 'cli-2' ? 1 : 0;
          const rechazadas = client.id === 'cli-4' ? 1 : 0;
          const tasaAprob = total > 0 ? (aprobadas / total) * 100 : client.kpis.tasaAprobacion;
          return {
            ...client,
            kpis: {
              ...client.kpis,
              proformasTotales: total,
              proformasAprobadas: aprobadas,
              proformasRechazadas: rechazadas,
              tasaAprobacion: Number(tasaAprob.toFixed(1)),
              cantidadReprocesos: isClientActiveToday ? (client.id === 'cli-4' ? 1 : 0) : 0,
              promedioVersiones: isClientActiveToday ? 1.0 : 1.0,
              tiempoPromedioAprobacionDias: Number((client.kpis.tiempoPromedioAprobacionDias * 0.7).toFixed(1)),
            },
          };
        }
        case 'semana': {
          const factor = 0.25;
          const total = Math.max(1, Math.round(client.kpis.proformasTotales * factor));
          const aprobadas = Math.round(client.kpis.proformasAprobadas * factor);
          const rechazadas = Math.round(client.kpis.proformasRechazadas * factor);
          const tasaAprob = total > 0 ? (aprobadas / total) * 100 : client.kpis.tasaAprobacion;
          return {
            ...client,
            kpis: {
              ...client.kpis,
              proformasTotales: total,
              proformasAprobadas: aprobadas,
              proformasRechazadas: rechazadas,
              tasaAprobacion: Number(tasaAprob.toFixed(1)),
              cantidadReprocesos: Math.max(0, Math.round(client.kpis.cantidadReprocesos * factor)),
              tiempoPromedioAprobacionDias: Number((client.kpis.tiempoPromedioAprobacionDias * 0.85).toFixed(1)),
            },
          };
        }
        case 'mes': {
          const factor = 0.55;
          const total = Math.max(2, Math.round(client.kpis.proformasTotales * factor));
          const aprobadas = Math.round(client.kpis.proformasAprobadas * factor);
          const rechazadas = Math.round(client.kpis.proformasRechazadas * factor);
          const tasaAprob = total > 0 ? (aprobadas / total) * 100 : client.kpis.tasaAprobacion;
          return {
            ...client,
            kpis: {
              ...client.kpis,
              proformasTotales: total,
              proformasAprobadas: aprobadas,
              proformasRechazadas: rechazadas,
              tasaAprobacion: Number(tasaAprob.toFixed(1)),
              cantidadReprocesos: Math.round(client.kpis.cantidadReprocesos * factor),
              tiempoPromedioAprobacionDias: client.kpis.tiempoPromedioAprobacionDias,
            },
          };
        }
        case 'trimestre': {
          const factor = 0.85;
          const total = Math.round(client.kpis.proformasTotales * factor);
          const aprobadas = Math.round(client.kpis.proformasAprobadas * factor);
          const rechazadas = Math.round(client.kpis.proformasRechazadas * factor);
          const tasaAprob = total > 0 ? (aprobadas / total) * 100 : client.kpis.tasaAprobacion;
          return {
            ...client,
            kpis: {
              ...client.kpis,
              proformasTotales: total,
              proformasAprobadas: aprobadas,
              proformasRechazadas: rechazadas,
              tasaAprobacion: Number(tasaAprob.toFixed(1)),
              cantidadReprocesos: Math.round(client.kpis.cantidadReprocesos * factor),
              tiempoPromedioAprobacionDias: client.kpis.tiempoPromedioAprobacionDias,
            },
          };
        }
        case 'ano':
        case 'todos':
        default:
          return client;
      }
    });
  }, [filters.periodo]);

  // Datos filtrados de Clientes según el Período y Cliente seleccionados
  const filteredClientesData = useMemo(() => {
    return clientesData.filter((client) => {
      if (filters.clienteId && filters.clienteId !== 'todos' && client.id !== filters.clienteId) {
        return false;
      }
      return true;
    });
  }, [clientesData, filters.clienteId]);

  // Paginación de tablas (máximo 10 líneas / clientes por página)
  const ITEMS_PER_PAGE = 10;
  const [pageClientes, setPageClientes] = useState(1);
  const [pageEjecutivos, setPageEjecutivos] = useState(1);
  const [pageProformas, setPageProformas] = useState(1);
  const [pageKpiProformas, setPageKpiProformas] = useState(1);

  // Resetear páginas cuando cambian los filtros, término de búsqueda o pestaña
  useEffect(() => {
    setPageClientes(1);
    setPageEjecutivos(1);
    setPageProformas(1);
    setPageKpiProformas(1);
  }, [filters, searchTerm, kpiFilter, activeTab]);

  // 1. Proformas paginadas (KPI drilldown)
  const safePageKpiProformas = Math.min(pageKpiProformas, Math.max(1, Math.ceil(kpiFilteredProformas.length / ITEMS_PER_PAGE)));
  const kpiProformasStartIndex = (safePageKpiProformas - 1) * ITEMS_PER_PAGE;
  const paginatedKpiProformas = useMemo(() => {
    return kpiFilteredProformas.slice(kpiProformasStartIndex, kpiProformasStartIndex + ITEMS_PER_PAGE);
  }, [kpiFilteredProformas, kpiProformasStartIndex]);

  // 2. Proformas paginadas (Búsqueda dinámica / Comercial)
  const safePageProformas = Math.min(pageProformas, Math.max(1, Math.ceil(dynamicFilteredProformas.length / ITEMS_PER_PAGE)));
  const proformasStartIndex = (safePageProformas - 1) * ITEMS_PER_PAGE;
  const paginatedDynamicProformas = useMemo(() => {
    return dynamicFilteredProformas.slice(proformasStartIndex, proformasStartIndex + ITEMS_PER_PAGE);
  }, [dynamicFilteredProformas, proformasStartIndex]);

  // 3. Ejecutivos paginados
  const safePageEjecutivos = Math.min(pageEjecutivos, Math.max(1, Math.ceil(filteredEjecutivosData.length / ITEMS_PER_PAGE)));
  const ejecutivosStartIndex = (safePageEjecutivos - 1) * ITEMS_PER_PAGE;
  const paginatedEjecutivosData = useMemo(() => {
    return filteredEjecutivosData.slice(ejecutivosStartIndex, ejecutivosStartIndex + ITEMS_PER_PAGE);
  }, [filteredEjecutivosData, ejecutivosStartIndex]);

  // 4. Clientes paginados (máximo 10 clientes por página)
  const safePageClientes = Math.min(pageClientes, Math.max(1, Math.ceil(filteredClientesData.length / ITEMS_PER_PAGE)));
  const clientesStartIndex = (safePageClientes - 1) * ITEMS_PER_PAGE;
  const paginatedClientesData = useMemo(() => {
    return filteredClientesData.slice(clientesStartIndex, clientesStartIndex + ITEMS_PER_PAGE);
  }, [filteredClientesData, clientesStartIndex]);

  const resetFilters = () => {
    setFilters({
      periodo: 'mes',
      ejecutivoId: 'todos',
      clienteId: 'todos',
      rut: '',
      cuentaCorriente: '',
      estadoProforma: [],
      version: 'todos',
      resultadoAprobacion: 'todos',
      motivoRechazo: 'todos',
    });
    setKpiFilter('todos');
    setTipoServicioFilter('todos');
    setSearchTerm('');
    setPageClientes(1);
    setPageEjecutivos(1);
    setPageProformas(1);
    setPageKpiProformas(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-h1 font-bold text-gray-900 dark:text-gray-100">
          Hola, {user?.name?.split(' ')[0] || 'Carlos'} 👋
        </h1>
        <p className="text-caption text-gray-600 dark:text-gray-400">
          Rol: <span className="font-semibold text-purple-700 dark:text-purple-400">Jefatura de facturación</span> · Supervisión centralizada, control de analistas y clientes
        </p>
      </div>

      {/* Pestañas de Vistas del Dashboard */}
      <div className="flex p-1 bg-gray-100/80 dark:bg-slate-800/80 rounded-2xl w-fit">
        <button
          onClick={() => setActiveTab('comercial')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'comercial'
            ? 'bg-purple-600 text-white shadow-xs'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
            }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Dashboard comercial</span>
        </button>

        <button
          onClick={() => setActiveTab('ejecutivos')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'ejecutivos' || activeTab === 'analistas'
            ? 'bg-purple-600 text-white shadow-xs'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
            }`}
        >
          <Users className="w-4 h-4" />
          <span>KPIs por analista ({filteredEjecutivosData.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('clientes')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'clientes'
            ? 'bg-purple-600 text-white shadow-xs'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
            }`}
        >
          <Building2 className="w-4 h-4" />
          <span>KPIs por cliente ({filteredClientesData.length})</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* PESTAÑA 1: DASHBOARD COMERCIAL GENERAL (Punto 5 Requerimiento Jira)        */}
      {/* ========================================================================= */}
      {activeTab === 'comercial' && (
        <div className="space-y-6">
          {/* 1. Tarjetas Principales de KPIs Interactivas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-3">
            {/* KPI 1: Totales */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setKpiFilter('todos')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setKpiFilter('todos'); }}
              title="Haz clic para ver la vista general del dashboard"
              className={`p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs ${kpiFilter === 'todos'
                ? 'bg-purple-50/90 dark:bg-purple-950/40 border-purple-600 ring-2 ring-purple-600/30 shadow-md'
                : 'bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-600/40 hover:shadow-sm'
                }`}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  Total proformas
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 flex items-center gap-0.5 ${kpiFilter === 'todos'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-white/5'
                  }`}>
                  {kpiFilter === 'todos' && <Check className="w-2.5 h-2.5" />}
                  {kpiFilter === 'todos' ? 'Activo' : 'General'}
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpiFilter === 'todos'
                  ? 'bg-purple-600 text-white'
                  : 'bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300'
                  }`}>
                  <FileText className="w-5 h-5" />
                </div>
                <div className="text-2xl lg:text-3xl font-black text-gray-900 dark:text-white leading-none">
                  {kpisComerciales.total}
                </div>
              </div>
              <div className="text-[11px] text-purple-700 dark:text-purple-300 font-bold leading-tight">
                {formatCurrency(kpisComerciales.montoTotal)}
              </div>
            </div>

            {/* KPI 2: Aprobadas */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setKpiFilter((prev) => (prev === 'aprobadas' ? 'todos' : 'aprobadas'))}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setKpiFilter((prev) => (prev === 'aprobadas' ? 'todos' : 'aprobadas')); }}
              title={kpiFilter === 'aprobadas' ? 'Haz clic para quitar filtro' : 'Haz clic para listar solo proformas aprobadas'}
              className={`p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs ${kpiFilter === 'aprobadas'
                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-600 ring-2 ring-emerald-600/30 shadow-md'
                : 'bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-emerald-300 dark:hover:border-emerald-600/40 hover:shadow-sm'
                }`}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  Aprobadas
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 flex items-center justify-center ${kpiFilter === 'aprobadas'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60'
                  }`}>
                  Listas
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpiFilter === 'aprobadas'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                  }`}>
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="text-2xl lg:text-3xl font-black text-emerald-600 dark:text-emerald-400 leading-none">
                  {kpisComerciales.aprobadas}
                </div>
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold leading-tight">
                {kpisComerciales.tasaAprobacion}% Éxito
              </div>
            </div>

            {/* KPI 3: Pendientes V°B° */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setKpiFilter((prev) => (prev === 'revision' ? 'todos' : 'revision'))}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setKpiFilter((prev) => (prev === 'revision' ? 'todos' : 'revision')); }}
              title={kpiFilter === 'revision' ? 'Haz clic para quitar filtro' : 'Haz clic para listar pendientes de autorización'}
              className={`p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs ${kpiFilter === 'revision'
                ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-600 ring-2 ring-amber-600/30 shadow-md'
                : 'bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-amber-300 dark:hover:border-amber-600/40 hover:shadow-sm'
                }`}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  Pendientes V°B°
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 flex items-center justify-center ${kpiFilter === 'revision'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60'
                  }`}>
                  Por V°B°
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpiFilter === 'revision'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300'
                  }`}>
                  <Hourglass className="w-5 h-5" />
                </div>
                <div className="text-2xl lg:text-3xl font-black text-amber-600 dark:text-amber-400 leading-none">
                  {kpisComerciales.enRevision}
                </div>
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-400 font-bold leading-tight">
                Por autorizar
              </div>
            </div>

            {/* KPI 4: Rechazos */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setKpiFilter((prev) => (prev === 'rechazadas' ? 'todos' : 'rechazadas'))}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setKpiFilter((prev) => (prev === 'rechazadas' ? 'todos' : 'rechazadas')); }}
              title={kpiFilter === 'rechazadas' ? 'Haz clic para quitar filtro' : 'Haz clic para listar proformas rechazadas'}
              className={`p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs ${kpiFilter === 'rechazadas'
                ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-600 ring-2 ring-rose-600/30 shadow-md'
                : 'bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-rose-300 dark:hover:border-rose-600/40 hover:shadow-sm'
                }`}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  Rechazos
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 flex items-center justify-center ${kpiFilter === 'rechazadas'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-rose-700 dark:text-rose-400 bg-rose-100 dark:bg-rose-950/60'
                  }`}>
                  Rechazos
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpiFilter === 'rechazadas'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                  }`}>
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div className="text-2xl lg:text-3xl font-black text-rose-600 dark:text-rose-400 leading-none">
                  {kpisComerciales.rechazadas}
                </div>
              </div>
              <div className="text-[11px] text-rose-700 dark:text-rose-400 font-bold leading-tight">
                {kpisComerciales.tasaRechazo}% Tasa
              </div>
            </div>

            {/* KPI 5: Pendientes por Facturar */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setKpiFilter((prev) => (prev === 'pendientes_facturar' ? 'todos' : 'pendientes_facturar'))}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setKpiFilter((prev) => (prev === 'pendientes_facturar' ? 'todos' : 'pendientes_facturar')); }}
              title={kpiFilter === 'pendientes_facturar' ? 'Haz clic para quitar filtro' : 'Haz clic para listar pendientes por facturar (OF entregadas)'}
              className={`p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs ${kpiFilter === 'pendientes_facturar'
                ? 'bg-sky-50/90 dark:bg-sky-950/40 border-sky-600 ring-2 ring-sky-600/30 shadow-md'
                : 'bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-sky-300 dark:hover:border-sky-600/40 hover:shadow-sm'
                }`}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  Pendientes por facturar
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 flex items-center justify-center ${kpiFilter === 'pendientes_facturar'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-sky-700 dark:text-sky-400 bg-sky-100 dark:bg-sky-950/60'
                  }`}>
                  Por facturar
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpiFilter === 'pendientes_facturar'
                  ? 'bg-sky-600 text-white'
                  : 'bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300'
                  }`}>
                  <FileClock className="w-5 h-5" />
                </div>
                <div className="text-2xl lg:text-3xl font-black text-sky-600 dark:text-sky-400 leading-none">
                  {kpisComerciales.pendientesFacturar}
                </div>
              </div>
              <div className="text-[11px] text-sky-700 dark:text-sky-400 font-bold leading-tight">
                {formatCurrency(kpisComerciales.montoPendientesFacturar)}
              </div>
            </div>

            {/* KPI 6: Facturadas SAP */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setKpiFilter((prev) => (prev === 'facturadas' ? 'todos' : 'facturadas'))}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setKpiFilter((prev) => (prev === 'facturadas' ? 'todos' : 'facturadas')); }}
              title={kpiFilter === 'facturadas' ? 'Haz clic para quitar filtro' : 'Haz clic para listar proformas facturadas'}
              className={`p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs ${kpiFilter === 'facturadas'
                ? 'bg-purple-50/90 dark:bg-purple-950/40 border-purple-600 ring-2 ring-purple-600/30 shadow-md'
                : 'bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-600/40 hover:shadow-sm'
                }`}
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  Facturadas SAP
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 flex items-center justify-center ${kpiFilter === 'facturadas'
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'text-purple-700 dark:text-purple-400 bg-purple-100 dark:bg-purple-950/60'
                  }`}>
                  En SAP
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpiFilter === 'facturadas'
                  ? 'bg-purple-600 text-white'
                  : 'bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300'
                  }`}>
                  <Receipt className="w-5 h-5" />
                </div>
                <div className="text-2xl lg:text-3xl font-black text-purple-700 dark:text-purple-300 leading-none">
                  {kpisComerciales.facturadas}
                </div>
              </div>
              <div className="text-[11px] text-purple-700 dark:text-purple-300 font-bold leading-tight">
                Emitidas en SAP
              </div>
            </div>

            {/* KPI 6: T. Aprobación Promedio */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setActiveTab('ejecutivos')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveTab('ejecutivos'); }}
              title="Haz clic para ver el detalle de desempeño por analista"
              className="p-3.5 rounded-2xl border relative overflow-hidden group transition-all cursor-pointer select-none flex flex-col justify-between shadow-2xs bg-white dark:bg-slate-900 border-purple-900/10 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-600/40 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-1 mb-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight">
                  T. aprobación
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 text-indigo-700 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-950/60 flex items-center gap-0.5">
                  <span>Analistas</span>
                  <ChevronRight className="w-2.5 h-2.5" />
                </span>
              </div>
              <div className="flex items-center gap-2.5 my-2">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl lg:text-3xl font-black text-gray-900 dark:text-white leading-none">
                    {kpisComerciales.tiempoPromedioAprobacionRaw}
                  </span>
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    días
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400 font-bold leading-tight">
                Versiones: {kpisComerciales.promedioVersiones}
              </div>
            </div>
          </div>

          {/* 2. TABLA DINÁMICA DE PROFORMAS DEL KPI SELECCIONADO (Si hay filtro de KPI activo) */}
          {kpiFilter !== 'todos' && (
            <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200 dark:border-white/10 overflow-hidden shadow-sm animate-in fade-in duration-200">
              <div className="p-4 border-b border-gray-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-50/40 dark:bg-purple-950/20">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${kpiFilter === 'aprobadas'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : kpiFilter === 'revision'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                        : kpiFilter === 'rechazadas'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          : kpiFilter === 'pendientes_facturar'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                            : 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300'
                      }`}>
                      {kpiFilter === 'aprobadas' && '✅ Proformas Aprobadas / Facturadas'}
                      {kpiFilter === 'revision' && '⏳ Proformas Pendientes de Autorización V°B°'}
                      {kpiFilter === 'rechazadas' && '⚠️ Proformas en Rechazo / Derivadas a KAM'}
                      {kpiFilter === 'facturadas' && '📄 Proformas Facturadas en SAP'}
                      {kpiFilter === 'pendientes_facturar' && '📋 Pendientes por Facturar (OF Entregadas)'}
                    </span>
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                      ({kpiFilteredProformas.length} proformas)
                    </span>
                  </div>
                  {kpiFilter !== 'pendientes_facturar' && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Visualización directa de elementos resultantes según la tarjeta de métrica seleccionada.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {kpiFilter === 'pendientes_facturar' && (
                    <div className="w-52">
                      <CustomSelect
                        value={tipoServicioFilter}
                        onChange={(val) => {
                          setTipoServicioFilter(val);
                          setPageKpiProformas(1);
                        }}
                        placeholder="Todos los servicios"
                        options={[
                          { value: 'todos', label: 'Tipo de servicio: Todos' },
                          ...TIPOS_SERVICIO_FACTURACION.map((tipo) => ({
                            value: tipo,
                            label: tipo,
                          })),
                        ]}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleExportarProformasPDF(
                        kpiFilteredProformas,
                        `Proformas - ${kpiFilter === 'aprobadas'
                          ? 'Aprobadas y Facturadas'
                          : kpiFilter === 'revision'
                            ? 'Pendientes de Autorización V°B°'
                            : kpiFilter === 'rechazadas'
                              ? 'En Rechazo o Derivadas a KAM'
                              : kpiFilter === 'facturadas'
                                ? 'Facturadas en SAP'
                                : kpiFilter === 'pendientes_facturar'
                                  ? 'Pendientes por Facturar'
                                  : 'Reporte'
                        }`,
                        `Reporte_Proformas_${kpiFilter}`
                      )
                    }
                    className="px-3.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0 active:scale-95 group"
                    title="Descargar tabla completa en documento PDF"
                  >
                    <Download className="w-4 h-4 transition-colors" />
                    <span>Descargar PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKpiFilter('todos');
                      setTipoServicioFilter('todos');
                    }}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 shadow-2xs"
                  >
                    <XCircle className="w-4 h-4 text-purple-600" />
                    <span>Cerrar filtro de tarjeta</span>
                  </button>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <table className={cn("w-full text-left border-collapse text-xs", kpiFilter === 'pendientes_facturar' ? 'min-w-[720px]' : 'min-w-[850px]')}>
                  <thead>
                    {kpiFilter === 'pendientes_facturar' ? (
                      <tr className="bg-sky-50/70 dark:bg-sky-950/40 border-b border-sky-100 dark:border-white/5 text-[10px] font-bold text-gray-700 dark:text-gray-300">
                        <th className="py-2.5 px-3">Nombre del cliente</th>
                        <th className="py-2.5 px-3 text-center">Tipo de servicio</th>
                        <th className="py-2.5 px-3 text-right">Monto</th>
                        <th className="py-2.5 px-3 text-center">Periodo de entrega</th>
                        <th className="py-2.5 px-3 text-right">Acciones</th>
                      </tr>
                    ) : (
                      <tr className="bg-purple-50/60 dark:bg-purple-950/40 border-b border-purple-100 dark:border-white/5 text-[10px] font-bold text-gray-600 dark:text-gray-400">
                        <th className="py-2.5 px-3">Proforma ID</th>
                        <th className="py-2.5 px-2">Cliente / razón social</th>
                        <th className="py-2.5 px-2">Analista</th>
                        <th className="py-2.5 px-2 text-right">Monto</th>
                        <th className="py-2.5 px-1 text-center">Versión</th>
                        <th className="py-2.5 px-1 text-center">Estado comercial</th>
                        <th className="py-2.5 px-3 text-right">Acciones</th>
                      </tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-gray-700 dark:text-gray-300">
                    {kpiFilter === 'pendientes_facturar' && paginatedKpiProformas.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center text-gray-500 dark:text-gray-400">
                          <p className="text-xs font-medium">
                            No hay proformas pendientes por facturar para el tipo de servicio <span className="font-bold text-gray-700 dark:text-gray-200">{tipoServicioFilter}</span>.
                          </p>
                          <button
                            type="button"
                            onClick={() => setTipoServicioFilter('todos')}
                            className="mt-2 px-3 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 text-xs font-bold transition-colors cursor-pointer"
                          >
                            Ver todos los tipos de servicio
                          </button>
                        </td>
                      </tr>
                    )}
                    {paginatedKpiProformas.map((p) => {
                      const isExpanded = expandedRowIds.has(p.id);
                      const isPendingVb = p.estadoSupervision === 'Pendiente_Autorizacion' || p.estado === 'Pendiente de validación';

                      if (kpiFilter === 'pendientes_facturar') {
                        const servicioLabel = p.tipoServicio || 'Otro';
                        const semaforo = getSemaforoPeriodoEntrega(p);
                        return (
                          <React.Fragment key={p.id}>
                            <tr
                              id={`row-${p.id}`}
                              className={cn(
                                "transition-colors",
                                isExpanded
                                  ? "bg-sky-100/75 dark:bg-sky-950/60"
                                  : "hover:bg-sky-50/40 dark:hover:bg-sky-950/20"
                              )}
                            >
                              {/* 1. Nombre del cliente */}
                              <td className={cn("py-3 px-3", isExpanded && "border-l-4 border-l-sky-600 border-t-2 border-t-sky-400 dark:border-t-sky-500")}>
                                <div className="font-bold text-gray-900 dark:text-white leading-tight">
                                  {p.cliente}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] text-gray-500 font-mono">RUT: {p.rut}</span>
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-mono font-semibold">
                                    {p.id}
                                  </span>
                                </div>
                              </td>

                              {/* 2. Tipo de servicio */}
                              <td className={cn("py-3 px-3 text-center whitespace-nowrap", isExpanded && "border-t-2 border-t-sky-400 dark:border-t-sky-500")}>
                                <span
                                  className={cn(
                                    'inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-2xs',
                                    getTipoServicioBadgeClass(servicioLabel)
                                  )}
                                >
                                  {servicioLabel}
                                </span>
                              </td>

                              {/* 3. Monto */}
                              <td className={cn("py-3 px-3 text-right font-mono font-black text-gray-900 dark:text-white text-sm", isExpanded && "border-t-2 border-t-sky-400 dark:border-t-sky-500")}>
                                {p.montoFormatted || formatCurrency(p.monto)}
                              </td>

                              {/* 4. Periodo de entrega (Semáforo por antigüedad) */}
                              <td className={cn("py-3 px-3 text-center whitespace-nowrap", isExpanded && "border-t-2 border-t-sky-400 dark:border-t-sky-500")}>
                                <span
                                  title={semaforo.tooltip}
                                  className={cn(
                                    'inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-bold border shadow-2xs',
                                    semaforo.badgeClass
                                  )}
                                >
                                  <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', semaforo.dotClass)} />
                                  <span>{p.periodoEntregaOF || 'Agosto 2026 (Quincena 1)'}</span>
                                  <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-extrabold leading-none', semaforo.tagClass)}>
                                    {semaforo.mesesLabel}
                                  </span>
                                </span>
                              </td>

                              {/* 5. Acciones */}
                              <td className={cn("py-3 px-3 text-right", isExpanded && "border-r-2 border-r-sky-300 dark:border-r-sky-700/50 border-t-2 border-t-sky-400 dark:border-t-sky-500")}>
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    disabled={Boolean(p.castigada)}
                                    onClick={() => {
                                      if (p.castigada) return;
                                      setPunishingProforma(p);
                                      setCastigoEvidenciaFile(null);
                                      setCastigoEvidenciaPreviewUrl(null);
                                    }}
                                    className={cn(
                                      'p-1.5 rounded-lg border transition-all shadow-2xs',
                                      p.castigada
                                        ? 'border-gray-200/80 dark:border-white/10 bg-gray-100/70 dark:bg-slate-800/40 text-gray-400 dark:text-gray-600 cursor-not-allowed opacity-60'
                                        : 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/80 hover:bg-rose-600 dark:bg-rose-950/60 dark:hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white cursor-pointer'
                                    )}
                                    title={p.castigada ? 'OF ya castigada (No facturable)' : 'Castigar OF'}
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDescargarProforma(p)}
                                    className="p-1.5 rounded-lg border border-sky-200/80 dark:border-sky-800/60 bg-sky-100/80 hover:bg-sky-600 dark:bg-sky-950/60 dark:hover:bg-sky-600 text-sky-700 hover:text-white dark:text-sky-300 dark:hover:text-white transition-all cursor-pointer shadow-2xs group"
                                    title="Descargar proforma / OF (PDF / Excel)"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleRowExpanded(p.id)}
                                    className={cn(
                                      'p-1.5 rounded-lg border transition-all cursor-pointer shadow-2xs',
                                      isExpanded
                                        ? 'bg-sky-100 dark:bg-sky-900/60 border-sky-300 text-sky-700 dark:text-sky-200'
                                        : 'border-gray-200/80 dark:border-white/10 bg-gray-50/80 hover:bg-gray-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-gray-500 hover:text-gray-800 dark:hover:text-white'
                                    )}
                                    title={isExpanded ? 'Ocultar observación y detalle' : 'Ver observación y detalle ampliado'}
                                  >
                                    <ChevronDown
                                      className={cn(
                                        'w-3.5 h-3.5 transition-transform duration-200',
                                        isExpanded && 'rotate-180 text-sky-700 dark:text-sky-200'
                                      )}
                                    />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {isExpanded && renderExpandedDetails(p, 5, { showObservacionFacturacion: true })}
                          </React.Fragment>
                        );
                      }

                      return (
                        <React.Fragment key={p.id}>
                          <tr
                            id={`row-${p.id}`}
                            className={cn(
                              "transition-colors",
                              isExpanded
                                ? "bg-purple-100/75 dark:bg-purple-950/60"
                                : "hover:bg-purple-50/40 dark:hover:bg-purple-950/20"
                            )}
                          >
                            <td className={cn("py-2.5 px-3 font-mono font-bold text-purple-700 dark:text-purple-300", isExpanded && "border-l-4 border-l-purple-600 border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              {p.id}
                            </td>
                            <td className={cn("py-2.5 px-2", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              <div className="font-bold text-gray-900 dark:text-white leading-tight">{p.cliente}</div>
                              <span className="text-[10px] text-gray-500 font-mono block">RUT: {p.rut}</span>
                            </td>
                            <td className={cn("py-2.5 px-2 font-medium", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              {p.ejecutivoNombre || 'Ana Valenzuela'}
                            </td>
                            <td className={cn("py-2.5 px-2 text-right font-mono font-bold text-gray-900 dark:text-white", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              {p.montoFormatted}
                            </td>
                            <td className={cn("py-2.5 px-1 text-center font-mono font-bold text-purple-700 dark:text-purple-300", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              {p.versionActual || 'v1'}
                            </td>
                            <td className={cn("py-2.5 px-1 text-center", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.estado.includes('Aprobada') || p.estado === 'Facturado'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : p.estado === 'Pendiente de validación'
                                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                }`}>
                                {p.estado}
                              </span>
                            </td>
                            <td className={cn("py-2.5 px-3 text-right", isExpanded && "border-r-2 border-r-purple-300 dark:border-r-purple-700/50 border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                              <div className="flex items-center justify-end gap-1">
                                {/* 1. Icono Derivadas / Comparar Versiones (Diff) */}
                                <button
                                  type="button"
                                  onClick={() => setComparingProforma(p)}
                                  className="p-1.5 rounded-lg border border-purple-200/80 dark:border-purple-800/60 bg-purple-50/80 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900/70 text-purple-700 dark:text-purple-300 transition-colors cursor-pointer shadow-2xs"
                                  title="Comparar Versiones (Diff) / Derivadas"
                                >
                                  <GitCompare className="w-3.5 h-3.5" />
                                </button>

                                {/* 2. Icono Rechazar (X) - solo visible si está pendiente de V°B° */}
                                {isPendingVb && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingProforma(p);
                                      setRejectionReason('Tarifa');
                                      setRejectionObservations('');
                                    }}
                                    className="p-1.5 rounded-lg border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer shadow-2xs"
                                    title="Rechazar / Devolver V2 con observaciones"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {/* 3. Icono Aprobar - solo visible si está pendiente de V°B° */}
                                {isPendingVb && (
                                  <button
                                    type="button"
                                    onClick={() => setApprovingProforma(p)}
                                    className="p-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer shadow-2xs"
                                    title="Aprobar V2 (Otorgar V°B° de Jefatura)"
                                  >
                                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                  </button>
                                )}

                                {/* 4. Icono Descarga */}
                                <button
                                  type="button"
                                  onClick={() => handleDescargarProforma(p)}
                                  className="p-1.5 rounded-lg border border-purple-200/80 dark:border-purple-800/60 bg-purple-100/80 hover:bg-purple-700 dark:bg-purple-950/60 dark:hover:bg-purple-600 text-purple-700 hover:text-white dark:text-purple-300 dark:hover:text-white transition-all cursor-pointer shadow-2xs group"
                                  title="Descargar proforma (PDF / Excel)"
                                >
                                  <Download className="w-3.5 h-3.5 transition-colors" />
                                </button>

                                {/* 5. Icono Chevron para desplegar información extendida */}
                                <button
                                  type="button"
                                  onClick={() => toggleRowExpanded(p.id)}
                                  className={cn(
                                    'p-1.5 rounded-lg border transition-all cursor-pointer shadow-2xs',
                                    isExpanded
                                      ? 'bg-purple-100 dark:bg-purple-900/60 border-purple-300 text-purple-700 dark:text-purple-200'
                                      : 'border-gray-200/80 dark:border-white/10 bg-gray-50/80 hover:bg-gray-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-gray-500 hover:text-gray-800 dark:hover:text-white'
                                  )}
                                  title={isExpanded ? 'Ocultar información detallada' : 'Ver alertas, observaciones y motivo de rechazo'}
                                >
                                  <ChevronDown
                                    className={cn(
                                      'w-3.5 h-3.5 transition-transform duration-200',
                                      isExpanded && 'rotate-180 text-purple-700 dark:text-purple-200'
                                    )}
                                  />
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && renderExpandedDetails(p, 7)}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Paginador para proformas de tarjeta KPI */}
              <TablePagination
                currentPage={safePageKpiProformas}
                totalItems={kpiFilteredProformas.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setPageKpiProformas}
                itemLabel="proformas"
              />
            </div>
          )}

          {/* 3. CARD UNIFICADA: FILTROS + RESULTADOS DE BÚSQUEDA DINÁMICOS (Visible solo cuando el KPI seleccionado es 'todos' / Total Proformas) */}
          {kpiFilter === 'todos' && (
            <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200/90 dark:border-purple-900/50 overflow-hidden shadow-xs animate-in fade-in duration-200">
              {/* Sección Superior: Filtros */}
              <DashboardFiltersPanel
                tab="comercial"
                totalFoundText={`${dynamicFilteredProformas.length} proformas encontradas`}
                filters={filters}
                setFilters={setFilters}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                activeFiltersCount={activeFiltersCount}
                resetFilters={resetFilters}
                isFilterPanelOpen={isFilterPanelOpen}
                setIsFilterPanelOpen={setIsFilterPanelOpen}
              />

              {/* Separador de línea gris */}
              <div className="border-t border-gray-200 dark:border-white/10" />

              {/* Sección Inferior: Header de Tabla de Resultados */}
              <div className="p-4 border-b border-gray-100 dark:border-white/10 bg-purple-50/30 dark:bg-purple-950/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    Resultados de búsqueda y filtros dinámicos
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Listado sincronizado en tiempo real según los filtros y términos de búsqueda seleccionados arriba.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleExportarProformasPDF(
                      dynamicFilteredProformas,
                      'Resultados de Búsqueda y Filtros Dinámicos',
                      'Reporte_Proformas_Comercial'
                    )
                  }
                  className="px-3.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0 active:scale-95 group"
                  title="Descargar tabla completa en documento PDF"
                >
                  <Download className="w-4 h-4 transition-colors" />
                  <span>Descargar PDF</span>
                </button>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[900px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-purple-50/60 dark:bg-purple-950/40 border-b border-purple-100 dark:border-white/5 text-[10px] font-bold text-gray-600 dark:text-gray-400">
                      <th className="py-3 px-3">Proforma ID</th>
                      <th className="py-3 px-2">Cliente / razón social</th>
                      <th className="py-3 px-2">Analista responsable</th>
                      <th className="py-3 px-2 text-right">Monto</th>
                      <th className="py-3 px-1 text-center">Versión</th>
                      <th className="py-3 px-1 text-center">Supervisión V°B°</th>
                      <th className="py-3 px-1 text-center">Estado comercial</th>
                      <th className="py-3 px-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-gray-700 dark:text-gray-300">
                    {dynamicFilteredProformas.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-gray-500 dark:text-gray-400">
                          <div className="max-w-xs mx-auto space-y-2">
                            <p className="font-semibold text-gray-800 dark:text-gray-200">
                              No se encontraron proformas con los filtros seleccionados.
                            </p>
                            <p className="text-xs text-gray-400">
                              Prueba ajustando los criterios de búsqueda o restableciendo los filtros.
                            </p>
                            <button
                              onClick={resetFilters}
                              className="mt-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                            >
                              Restablecer todos los filtros
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedDynamicProformas.map((p) => {
                        const isExpanded = expandedRowIds.has(p.id);
                        const isPendingVb = p.estadoSupervision === 'Pendiente_Autorizacion' || p.estado === 'Pendiente de validación';
                        return (
                          <React.Fragment key={p.id}>
                            <tr
                              id={`row-${p.id}`}
                              className={cn(
                                "transition-colors",
                                isExpanded
                                  ? "bg-purple-100/75 dark:bg-purple-950/60"
                                  : "hover:bg-purple-50/40 dark:hover:bg-purple-950/20"
                              )}
                            >
                              <td className={cn("py-3 px-3 font-mono font-bold text-purple-700 dark:text-purple-300", isExpanded && "border-l-4 border-l-purple-600 border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                {p.id}
                              </td>
                              <td className={cn("py-3 px-2", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                <div className="font-bold text-gray-900 dark:text-white leading-tight">{p.cliente}</div>
                                <span className="text-[10px] text-gray-500 font-mono block">RUT: {p.rut}</span>
                              </td>
                              <td className={cn("py-3 px-2 font-medium", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                {p.ejecutivoNombre || 'Ana Valenzuela'}
                              </td>
                              <td className={cn("py-3 px-2 text-right font-mono font-bold text-gray-900 dark:text-white", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                {p.montoFormatted}
                              </td>
                              <td className={cn("py-3 px-1 text-center font-mono font-bold text-purple-700 dark:text-purple-300", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                {p.versionActual || 'v1'}
                              </td>
                              <td className={cn("py-3 px-1 text-center", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.estadoSupervision === 'Pendiente_Autorizacion' || p.estado === 'Pendiente de validación'
                                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 animate-pulse'
                                    : p.estadoSupervision === 'Autorizada'
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                      : 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-300'
                                    }`}
                                >
                                  {p.estadoSupervision || 'No requiere'}
                                </span>
                              </td>
                              <td className={cn("py-3 px-1 text-center", isExpanded && "border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.estado.includes('Aprobada') || p.estado === 'Facturado'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                  : p.estado === 'Pendiente de validación'
                                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                  }`}>
                                  {p.estado}
                                </span>
                              </td>
                              <td className={cn("py-3 px-3 text-right", isExpanded && "border-r-2 border-r-purple-300 dark:border-r-purple-700/50 border-t-2 border-t-purple-400 dark:border-t-purple-500")}>
                                <div className="flex items-center justify-end gap-1">
                                  {/* 1. Icono Derivadas / Comparar Versiones (Diff) */}
                                  <button
                                    type="button"
                                    onClick={() => setComparingProforma(p)}
                                    className="p-1.5 rounded-lg border border-purple-200/80 dark:border-purple-800/60 bg-purple-50/80 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900/70 text-purple-700 dark:text-purple-300 transition-colors cursor-pointer shadow-2xs"
                                    title="Comparar Versiones (Diff) / Derivadas"
                                  >
                                    <GitCompare className="w-3.5 h-3.5" />
                                  </button>

                                  {/* 2. Icono Rechazar (X) - solo visible si está pendiente de V°B° */}
                                  {isPendingVb && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectingProforma(p);
                                        setRejectionReason('Tarifa');
                                        setRejectionObservations('');
                                      }}
                                      className="p-1.5 rounded-lg border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer shadow-2xs"
                                      title="Rechazar / Devolver V2 con observaciones"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {/* 3. Icono Aprobar - solo visible si está pendiente de V°B° */}
                                  {isPendingVb && (
                                    <button
                                      type="button"
                                      onClick={() => setApprovingProforma(p)}
                                      className="p-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer shadow-2xs"
                                      title="Aprobar V2 (Otorgar V°B° de Jefatura)"
                                    >
                                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                    </button>
                                  )}

                                  {/* 4. Icono Descarga */}
                                  <button
                                    type="button"
                                    onClick={() => handleDescargarProforma(p)}
                                    className="p-1.5 rounded-lg border border-purple-200/80 dark:border-purple-800/60 bg-purple-100/80 hover:bg-purple-700 dark:bg-purple-950/60 dark:hover:bg-purple-600 text-purple-700 hover:text-white dark:text-purple-300 dark:hover:text-white transition-all cursor-pointer shadow-2xs group"
                                    title="Descargar proforma (PDF / Excel)"
                                  >
                                    <Download className="w-3.5 h-3.5 transition-colors" />
                                  </button>

                                  {/* 5. Icono Chevron para desplegar información extendida */}
                                  <button
                                    type="button"
                                    onClick={() => toggleRowExpanded(p.id)}
                                    className={cn(
                                      'p-1.5 rounded-lg border transition-all cursor-pointer shadow-2xs',
                                      isExpanded
                                        ? 'bg-purple-100 dark:bg-purple-900/60 border-purple-300 text-purple-700 dark:text-purple-200'
                                        : 'border-gray-200/80 dark:border-white/10 bg-gray-50/80 hover:bg-gray-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-gray-500 hover:text-gray-800 dark:hover:text-white'
                                    )}
                                    title={isExpanded ? 'Ocultar información detallada' : 'Ver alertas, observaciones y motivo de rechazo'}
                                  >
                                    <ChevronDown
                                      className={cn(
                                        'w-3.5 h-3.5 transition-transform duration-200',
                                        isExpanded && 'rotate-180 text-purple-700 dark:text-purple-200'
                                      )}
                                    />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {isExpanded && renderExpandedDetails(p, 8)}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Paginador para búsqueda dinámica de proformas */}
              <TablePagination
                currentPage={safePageProformas}
                totalItems={dynamicFilteredProformas.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setPageProformas}
                itemLabel="proformas"
              />
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* PESTAÑA 2: KPIS POR ANALISTA (Punto 6 Requerimiento Jira)                   */}
      {/* ========================================================================= */}
      {(activeTab === 'ejecutivos' || activeTab === 'analistas') && (
        <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200/90 dark:border-purple-900/50 overflow-hidden shadow-xs animate-in fade-in duration-200">
          {/* Sección Superior: Filtros (Período, Cliente, Analista) */}
          <DashboardFiltersPanel
            tab="ejecutivos"
            totalFoundText={`${filteredEjecutivosData.length} analista${filteredEjecutivosData.length === 1 ? '' : 's'} encontrado${filteredEjecutivosData.length === 1 ? '' : 's'}`}
            filters={filters}
            setFilters={setFilters}
            activeFiltersCount={activeFiltersCount}
            resetFilters={resetFilters}
            isFilterPanelOpen={isFilterPanelOpen}
            setIsFilterPanelOpen={setIsFilterPanelOpen}
          />

          {/* Separador de línea gris */}
          <div className="border-t border-gray-200 dark:border-white/10" />

          {/* Sección Inferior: Header de Tabla de Analistas */}
          <div className="p-4 border-b border-gray-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-purple-50/30 dark:bg-purple-950/10">
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Desempeño individual de analistas de facturación
              </h3>
              <p className="text-xs text-gray-500">
                Permite identificar balance de carga de trabajo, eficiencia y oportunidades de mejora por analista según el período seleccionado.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportarAnalistasPDF}
              className="px-3.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0 active:scale-95 group"
              title="Descargar tabla completa en documento PDF"
            >
              <Download className="w-4 h-4 transition-colors" />
              <span>Descargar PDF</span>
            </button>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[980px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-purple-50/60 dark:bg-purple-950/40 border-b border-purple-100 dark:border-white/5 text-[10px] font-bold text-gray-600 dark:text-gray-400">
                  <th className="py-2.5 px-3 min-w-[170px]">
                    <Tooltip content="Analista de Facturación Especial asignado">
                      <span>Analista</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Cantidad de clientes en cartera asignados">
                      <span>Cartera</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Total de proformas emitidas en el período">
                      <span>Total PF</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Proformas aprobadas por el cliente">
                      <span>Aprob.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Proformas rechazadas comercialmente">
                      <span>Rech.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Proformas pendientes de revisión o respuesta">
                      <span className="text-amber-700 dark:text-amber-300 font-extrabold underline decoration-dotted">Pend.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Proformas expiradas por término de vigencia">
                      <span className="text-gray-700 dark:text-gray-300 font-extrabold underline decoration-dotted">Exp.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Tasa de aprobación porcentual">
                      <span>% Aprob.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Tasa de rechazo porcentual">
                      <span>% Rech.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Tiempo promedio de generación de proformas (días)">
                      <span>T. gen.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Tiempo promedio de aprobación del cliente (días)">
                      <span>T. aprob.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Promedio de versiones emitidas por proforma">
                      <span>Vers.</span>
                    </Tooltip>
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    <Tooltip content="Cantidad de reprocesos (proformas con 2 o más versiones)">
                      <span>Reproc.</span>
                    </Tooltip>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-gray-700 dark:text-gray-300">
                {filteredEjecutivosData.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-8 text-center text-gray-500 dark:text-gray-400 font-medium">
                      No se encontraron analistas con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  paginatedEjecutivosData.map((exe) => (
                    <tr key={exe.id} className="hover:bg-purple-50/40 dark:hover:bg-purple-950/20 transition-colors">
                      {/* Ejecutivo: Nombre y correo debajo */}
                      <td className="py-3 px-3 font-medium">
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-gray-900 dark:text-white leading-tight block truncate max-w-[180px]">
                            {exe.nombre}
                          </span>
                          <span className="text-[11px] text-gray-500 font-normal leading-tight mt-0.5 block truncate max-w-[180px]">
                            {exe.email}
                          </span>
                        </div>
                      </td>

                      {/* Clientes */}
                      <td className="py-3 px-2 text-center font-bold text-purple-700 dark:text-purple-300">
                        {exe.clientesAsignadosCount}
                      </td>

                      {/* Proformas */}
                      <td className="py-3 px-2 text-center font-bold">
                        {exe.proformasTotales}
                      </td>

                      {/* Aprobadas */}
                      <td className="py-3 px-2 text-center text-emerald-600 dark:text-emerald-400 font-semibold">
                        {exe.proformasAprobadas}
                      </td>

                      {/* Rechazadas */}
                      <td className="py-3 px-2 text-center text-red-600 dark:text-red-400 font-semibold">
                        {exe.proformasRechazadas}
                      </td>

                      {/* Pendientes */}
                      <td className="py-3 px-2 text-center text-amber-600 dark:text-amber-400 font-semibold">
                        {exe.proformasPendientes}
                      </td>

                      {/* Expiradas */}
                      <td className="py-3 px-2 text-center text-gray-500 dark:text-gray-400 font-medium">
                        {exe.proformasExpiradas}
                      </td>

                      {/* Tasa Aprobación */}
                      <td className="py-3 px-2 text-center">
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          {exe.tasaAprobacion}%
                        </span>
                      </td>

                      {/* Tasa Rechazo */}
                      <td className="py-3 px-2 text-center">
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300">
                          {exe.tasaRechazo}%
                        </span>
                      </td>

                      {/* Tiempos */}
                      <td className="py-3 px-2 text-center font-mono text-[11px]">
                        {exe.tiempoPromedioGeneracionDias}d
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-[11px]">
                        {exe.tiempoPromedioAprobacionDias}d
                      </td>

                      {/* Versiones y Reprocesos */}
                      <td className="py-3 px-2 text-center font-mono font-bold text-purple-700 dark:text-purple-300 text-[11px]">
                        {exe.promedioVersiones}v
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-amber-700 dark:text-amber-400 font-bold text-[11px]">
                        {exe.cantidadReprocesos}
                      </td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>

          {/* Paginador para desempeño de analistas */}
          <TablePagination
            currentPage={safePageEjecutivos}
            totalItems={filteredEjecutivosData.length}
            itemsPerPage={ITEMS_PER_PAGE}
            onPageChange={setPageEjecutivos}
            itemLabel="analistas"
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* PESTAÑA 3: KPIS POR CLIENTE (Punto 7 Requerimiento Jira)                   */}
      {/* ========================================================================= */}
      {activeTab === 'clientes' && (
        <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200/90 dark:border-purple-900/50 overflow-hidden shadow-xs animate-in fade-in duration-200">
          {/* Sección Superior: Filtros (Período, Cliente) */}
          <DashboardFiltersPanel
            tab="clientes"
            totalFoundText={`${filteredClientesData.length} cliente${filteredClientesData.length === 1 ? '' : 's'} encontrado${filteredClientesData.length === 1 ? '' : 's'}`}
            filters={filters}
            setFilters={setFilters}
            activeFiltersCount={activeFiltersCount}
            resetFilters={resetFilters}
            isFilterPanelOpen={isFilterPanelOpen}
            setIsFilterPanelOpen={setIsFilterPanelOpen}
          />

          {/* Separador de línea gris */}
          <div className="border-t border-gray-200 dark:border-white/10" />

          {/* Sección Inferior: Header de Tabla de Clientes */}
          <div className="p-4 border-b border-gray-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-purple-50/30 dark:bg-purple-950/10">
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Comportamiento y complejidad por cliente
              </h3>
              <p className="text-xs text-gray-500">
                Permite detectar clientes que presentan mayor nivel de complejidad, reprocesos o desviaciones tarifarias en el período seleccionado.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportarClientesPDF}
              className="px-3.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0 active:scale-95 group"
              title="Descargar tabla completa en documento PDF"
            >
              <Download className="w-4 h-4 transition-colors" />
              <span>Descargar PDF</span>
            </button>
          </div>

          <div className="w-full overflow-hidden">
            <table className="w-full table-fixed text-left border-collapse text-xs">
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[12%]" />
                <col className="w-[15%]" />
                <col className="w-[6%]" />
                <col className="w-[6%]" />
                <col className="w-[6%]" />
                <col className="w-[8%]" />
                <col className="w-[6%]" />
                <col className="w-[6%]" />
                <col className="w-[6%]" />
                <col className="w-[7%]" />
              </colgroup>
              <thead>
                <tr className="bg-purple-50/60 dark:bg-purple-950/40 border-b border-purple-100 dark:border-white/5 text-[10px] font-bold text-gray-600 dark:text-gray-400">
                  <th className="py-2.5 px-3">Cliente / razón social</th>
                  <th className="py-2.5 px-1.5">RUT</th>
                  <th className="py-2.5 px-1.5">Analista</th>
                  <th className="py-2.5 px-1 text-center">Total</th>
                  <th className="py-2.5 px-1 text-center">Aprob.</th>
                  <th className="py-2.5 px-1 text-center">Rech.</th>
                  <th className="py-2.5 px-1 text-center">% Aprob.</th>
                  <th className="py-2.5 px-1 text-center">Vers.</th>
                  <th className="py-2.5 px-1 text-center">Reproc.</th>
                  <th className="py-2.5 px-1 text-center">T. aprob.</th>
                  <th className="py-2.5 px-1 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-gray-700 dark:text-gray-300">
                {filteredClientesData.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-gray-500 dark:text-gray-400 font-medium">
                      No se encontraron clientes con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  paginatedClientesData.map((client) => (
                    <tr key={client.id} className="hover:bg-purple-50/40 dark:hover:bg-purple-950/20 transition-colors">
                      {/* Cliente */}
                      <td className="py-2.5 px-3 font-bold text-gray-900 dark:text-white">
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-gray-900 dark:text-white leading-tight block truncate max-w-[190px]">
                            {client.razonSocial}
                          </span>
                          {client.nombreFantasia && (
                            <span className="text-[10px] text-gray-500 dark:text-gray-400 font-normal leading-tight mt-0.5 block truncate max-w-[190px]">
                              {client.nombreFantasia}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* RUT */}
                      <td className="py-2.5 px-1.5 font-mono text-[11px] text-gray-700 dark:text-gray-300">
                        <span className="truncate block max-w-[100px]">{client.rut}</span>
                      </td>

                      {/* Ejecutivo */}
                      <td className="py-2.5 px-1.5">
                        {client.ejecutivoNombre ? (
                          <span className="font-semibold text-purple-700 dark:text-purple-300 text-[11px] block truncate max-w-[130px]">
                            {client.ejecutivoNombre}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-bold text-[10px]">
                            Sin asignar
                          </span>
                        )}
                      </td>

                      {/* Métricas */}
                      <td className="py-2.5 px-1 text-center font-bold">
                        {client.kpis.proformasTotales}
                      </td>
                      <td className="py-2.5 px-1 text-center text-emerald-600 font-semibold">
                        {client.kpis.proformasAprobadas}
                      </td>
                      <td className="py-2.5 px-1 text-center text-red-600 font-semibold">
                        {client.kpis.proformasRechazadas}
                      </td>
                      <td className="py-2.5 px-1 text-center">
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {client.kpis.tasaAprobacion}%
                        </span>
                      </td>
                      <td className="py-2.5 px-1 text-center font-mono font-bold text-purple-700 text-[11px]">
                        {client.kpis.promedioVersiones}v
                      </td>
                      <td className="py-2.5 px-1 text-center font-mono text-amber-700 font-bold text-[11px]">
                        {client.kpis.cantidadReprocesos}
                      </td>
                      <td className="py-2.5 px-1 text-center font-mono text-[11px]">
                        {client.kpis.tiempoPromedioAprobacionDias}d
                      </td>
                      <td className="py-2.5 px-1 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${client.estado === 'Activo'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-600'
                            }`}
                        >
                          {client.estado}
                        </span>
                      </td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>

          {/* Paginador para comportamiento por cliente */}
          <TablePagination
            currentPage={safePageClientes}
            totalItems={filteredClientesData.length}
            itemsPerPage={ITEMS_PER_PAGE}
            onPageChange={setPageClientes}
            itemLabel="clientes"
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DOBLE VALIDACIÓN - ACEPTAR / APROBAR PROFORMA                       */}
      {/* ========================================================================= */}
      {approvingProforma && (() => {
        const superaMontoMaximo = (approvingProforma.monto || 0) > 5000000;
        const isAprobarDisabled = Boolean(superaMontoMaximo && (!jefaturaAutoriza || !evidenciaFile));

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 p-5 max-w-lg w-full max-h-[95vh] overflow-y-auto shadow-2xl space-y-3 animate-in fade-in zoom-in-95 duration-200">
              {/* Cabecera del modal */}
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      ¿Estás seguro de aceptar la proforma?
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setApprovingProforma(null);
                    setJefaturaAutoriza('');
                    setEvidenciaFile(null);
                  }}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Ficha resumen: ID de la proforma, Cliente y Analista */}
              <div className="p-3 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 dark:text-gray-400 font-bold">ID proforma:</span>
                  <span className="font-mono font-bold text-purple-700 dark:text-purple-300">
                    {approvingProforma.id}
                  </span>
                </div>
                <div className="flex items-start justify-between text-xs gap-2">
                  <span className="text-gray-500 dark:text-gray-400 font-bold shrink-0">Cliente / razón social:</span>
                  <span className="font-bold text-gray-900 dark:text-white text-right">
                    {approvingProforma.cliente}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 dark:text-gray-400 font-bold">Analista responsable:</span>
                  <span className="font-semibold text-purple-700 dark:text-purple-300">
                    {approvingProforma.ejecutivoNombre || 'Ana Valenzuela'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-purple-100/60 dark:border-white/5">
                  <span className="text-gray-500 dark:text-gray-400 font-bold">Monto actual:</span>
                  <span className="font-mono font-black text-gray-900 dark:text-white">
                    {approvingProforma.montoFormatted}
                  </span>
                </div>
              </div>

              {/* Sección de autorización y evidencia */}
              <div className="space-y-3 pt-1">
                {/* Jefatura que autoriza: solo visible y obligatorio si supera $5.000.000 */}
                {superaMontoMaximo && (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Jefatura que autoriza: *
                    </label>
                    <CustomSelect
                      value={jefaturaAutoriza}
                      onChange={(val) => setJefaturaAutoriza(val)}
                      placeholder="-- Seleccionar jefatura --"
                      options={[
                        { value: 'Francisco Cruz', label: 'Francisco Cruz' },
                      ]}
                    />
                  </div>
                )}

                {/* Evidencia de la aprobación: Obligatorio si > $5M, Opcional si <= $5M */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                    {superaMontoMaximo ? 'Evidencia de la aprobación: *' : 'Evidencia de la aprobación (opcional):'}
                  </label>
                  {evidenciaFile ? (
                    <div className="flex items-center justify-between p-2.5 bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/50 rounded-xl text-xs">
                      <div className="flex items-center gap-2 truncate min-w-0">
                        <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                        <span className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                          {evidenciaFile.name}
                        </span>
                        <span className="text-[10px] text-gray-400 shrink-0">
                          ({(evidenciaFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEvidenciaFile(null)}
                        className="p-1 text-gray-400 hover:text-red-500 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                        title="Quitar archivo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 p-3 bg-gray-50 dark:bg-slate-800/60 border border-dashed border-gray-300 dark:border-white/20 hover:border-purple-500 dark:hover:border-purple-400 rounded-xl cursor-pointer transition-colors group">
                      <Upload className="w-4 h-4 text-gray-400 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors" />
                      <span className="text-xs text-gray-600 dark:text-gray-400 group-hover:text-purple-700 dark:group-hover:text-purple-300 font-medium">
                        Cargar evidencia (PDF o imagen)
                      </span>
                      <input
                        type="file"
                        accept=".pdf,image/png,image/jpeg,image/jpg"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setEvidenciaFile(file);
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Botones de acción: Cancelar (rojo secundario con contorno y texto) y Sí, aceptar (verde) */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setApprovingProforma(null);
                    setJefaturaAutoriza('');
                    setEvidenciaFile(null);
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isAprobarDisabled}
                  onClick={() => {
                    handleAprobarProforma(approvingProforma.id);
                    setApprovingProforma(null);
                    setJefaturaAutoriza('');
                    setEvidenciaFile(null);
                  }}
                  className={cn(
                    "px-4 py-1.5 text-xs font-bold rounded-xl text-white shadow-xs transition-colors flex items-center gap-1.5",
                    isAprobarDisabled
                      ? "bg-gray-300 dark:bg-slate-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                  )}
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Sí, aceptar</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL: DOBLE VALIDACIÓN - RECHAZAR / DEVOLVER PROFORMA                    */}
      {/* ========================================================================= */}
      {rejectingProforma && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-900/50 p-5 max-w-lg w-full max-h-[95vh] overflow-y-auto shadow-2xl space-y-3 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 flex items-center justify-center font-bold">
                  <XCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    ¿Estás seguro de rechazar la proforma?
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Doble validación de devolución con observaciones
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectingProforma(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ficha resumen con los datos requeridos: ID, Cliente y Ejecutivo */}
            <div className="p-3 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 dark:text-gray-400 font-bold">ID proforma:</span>
                <span className="font-mono font-bold text-purple-700 dark:text-purple-300">
                  {rejectingProforma.id}
                </span>
              </div>
              <div className="flex items-start justify-between text-xs gap-2">
                <span className="text-gray-500 dark:text-gray-400 font-bold shrink-0">Cliente / razón social:</span>
                <span className="font-bold text-gray-900 dark:text-white text-right">
                  {rejectingProforma.cliente}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 dark:text-gray-400 font-bold">Analista responsable:</span>
                <span className="font-semibold text-purple-700 dark:text-purple-300">
                  {rejectingProforma.ejecutivoNombre || 'Ana Valenzuela'}
                </span>
              </div>
            </div>

            <form onSubmit={handleConfirmRechazo} className="space-y-3">
              {/* Motivo de Rechazo Principal */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Motivo de rechazo / corrección: *
                </label>
                <CustomSelect
                  value={rejectionReason}
                  onChange={(val) => setRejectionReason(val)}
                  placeholder="-- Seleccionar motivo --"
                  required
                  options={[
                    'Tarifa',
                    'Inconsistencias en la validación',
                  ]}
                />
              </div>

              {/* Observaciones Obligatorias */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  {rejectionReason === 'Tarifa'
                    ? 'Observaciones detalladas para Pricing:'
                    : `Observaciones detalladas para el analista (${rejectingProforma.ejecutivoNombre || 'Ana Valenzuela'}):`} *
                </label>
                <textarea
                  value={rejectionObservations}
                  onChange={(e) => setRejectionObservations(e.target.value)}
                  required
                  placeholder={
                    rejectionReason === 'Tarifa'
                      ? 'Detalla la inconsistencia de tarifas para revisión y ajuste por el equipo de Pricing...'
                      : 'Detalla qué correcciones debe aplicar el analista antes de volver a solicitar V°B°...'
                  }
                  rows={2}
                  className="w-full p-2.5 text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-800 dark:text-gray-200 focus:border-red-600 focus:ring-2 focus:ring-red-600/10 outline-none resize-none"
                />
              </div>

              {/* Botones de confirmación: Cancelar (rojo secundario con contorno y texto) y Sí, rechazar (verde) */}
              <div className="flex items-center justify-end gap-2 pt-1 border-t border-gray-100 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setRejectingProforma(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!rejectionObservations.trim()}
                  className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Sí, rechazar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: COMPARADOR DE VERSIONES (DIFF)                                     */}
      {/* ========================================================================= */}
      {comparingProforma && (() => {
        const versions = comparingProforma.historialVersiones || [];

        // Determinar índice de la versión objetivo (la más reciente o versión actual)
        const targetIndex = versions.length > 1 ? versions.length - 1 : 1;
        // Determinar índice de la versión fuente (la versión inmediatamente anterior)
        const sourceIndex = targetIndex > 0 ? targetIndex - 1 : 0;

        const vSource = versions[sourceIndex] || versions[0];
        const vSourceVersion = vSource?.version || 'v1';
        const vSourceNum = vSource?.numeroVersion || (vSourceVersion === 'v2' ? 2 : vSourceVersion === 'v3' ? 3 : 1);

        const vTarget = versions[targetIndex] || {
          version: (comparingProforma.versionActual && comparingProforma.versionActual !== vSourceVersion)
            ? comparingProforma.versionActual
            : (vSourceVersion === 'v1' ? 'v2' : 'v3'),
          numeroVersion: vSourceVersion === 'v1' ? 2 : 3,
          fechaCreacion: comparingProforma.fecha,
          usuarioResponsable: comparingProforma.ejecutivoNombre,
          motivo: 'Recálculo con tarifas y cubicaje corregido',
          observaciones: 'Versión ajustada tras observaciones del cliente.',
          monto: comparingProforma.monto,
          items: vSource?.items,
        };

        const vTargetVersion = vTarget.version || (comparingProforma.versionActual && comparingProforma.versionActual !== vSourceVersion ? comparingProforma.versionActual : 'v2');
        const vTargetNum = vTarget.numeroVersion || (vTargetVersion === 'v3' ? 3 : vTargetVersion === 'v2' ? 2 : 2);

        const itemsToRender = (vTarget.items && vTarget.items.length > 0)
          ? vTarget.items
          : (vSource?.items && vSource.items.length > 0)
            ? vSource.items
            : [];

        const isPendingVb = comparingProforma.estadoSupervision === 'Pendiente_Autorizacion' || comparingProforma.estado === 'Pendiente de validación';

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-purple-200 dark:border-white/10 max-w-5xl w-full max-h-[95vh] overflow-y-auto shadow-2xl p-5 space-y-3.5 animate-in fade-in zoom-in-95 duration-200">
              {/* Header Modal Diff */}
              <div className="flex items-start justify-between gap-4 border-b border-gray-100 dark:border-white/10 pb-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold">
                    <GitCompare className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                        Comparador de versiones: {comparingProforma.id}
                      </h2>
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300">
                        {vSourceVersion} ➔ {vTargetVersion}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Cliente: <strong>{comparingProforma.cliente}</strong> (RUT: {comparingProforma.rut}) • Responsable: {comparingProforma.ejecutivoNombre || 'Ana Valenzuela'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setComparingProforma(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Comparación de Encabezado / Totales */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Versión 1 (Original / Rechazada) */}
                <div className="p-3 bg-red-50/50 dark:bg-red-950/20 border border-red-200/70 dark:border-red-900/40 rounded-xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-red-800 dark:text-red-300">
                      Versión {vSourceNum} (rechazada por cliente)
                    </span>
                    <span className="text-[11px] font-mono text-gray-500">
                      {vSource?.fechaCreacion || '24/08/2026'}
                    </span>
                  </div>
                  <div className="text-xl font-black text-red-900 dark:text-red-200">
                    {formatCurrency(vSource?.monto || comparingProforma.monto)}
                  </div>
                  <div className="text-xs text-red-800/80 dark:text-red-300/80">
                    <strong>Motivo de rechazo:</strong> {vSource?.motivo || comparingProforma.motivoRechazoPrincipal || 'Diferencias tarifarias'}
                  </div>
                  {vSource?.observaciones && (
                    <p className="text-[11px] text-gray-600 dark:text-gray-400 italic">
                      Obs: {vSource.observaciones}
                    </p>
                  )}
                </div>

                {/* Versión Destino (Ajustada / Nueva) */}
                <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      Versión {vTargetNum} (nueva versión ajustada)
                    </span>
                    <span className="text-[11px] font-mono text-gray-500">
                      {vTarget.fechaCreacion || new Date().toLocaleDateString('es-CL')}
                    </span>
                  </div>
                  <div className="text-xl font-black text-emerald-900 dark:text-emerald-200">
                    {formatCurrency(vTarget.monto || comparingProforma.monto)}
                  </div>
                  <div className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                    <strong>Ajuste realizado:</strong> {vTarget.motivo || 'Recálculo con tarifas y cubicaje corregido'}
                  </div>
                  {vTarget.observaciones && (
                    <p className="text-[11px] text-gray-600 dark:text-gray-400 italic">
                      Obs: {vTarget.observaciones}
                    </p>
                  )}
                </div>
              </div>

              {/* Comparador de Cambios por Ítem (Diff Tabla) */}
              <div>
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-purple-600" />
                  Desglose de ítems y modificaciones entre versiones
                </h3>

                <div className="border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden text-xs max-h-56 overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100/70 dark:bg-slate-800/70 text-[11px] text-gray-600 dark:text-gray-400 border-b border-gray-200 dark:border-white/10 sticky top-0 z-10 backdrop-blur-sm">
                        <th className="py-2 px-3">Código & Concepto</th>
                        <th className="py-2 px-3 text-right">Cant.</th>
                        <th className="py-2 px-3 text-right">Tarifa {vSourceVersion}</th>
                        <th className="py-2 px-3 text-right">Tarifa {vTargetVersion} (nueva)</th>
                        <th className="py-2 px-3 text-right">Total {vSourceVersion}</th>
                        <th className="py-2 px-3 text-right">Total {vTargetVersion}</th>
                        <th className="py-2 px-3 text-center">Variación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {itemsToRender.map((item) => {
                        const v1Item = vSource?.items?.find((i) => i.codigo === item.codigo);
                        const diff = item.total - (v1Item?.total || item.total);
                        return (
                          <tr key={item.id} className={item.ajustadoEnV2 ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''}>
                            <td className="py-2 px-3 font-medium">
                              <span className="font-mono text-purple-700 dark:text-purple-300 mr-1.5 font-bold">
                                {item.codigo}
                              </span>
                              {item.descripcion}
                              {item.ajustadoEnV2 && (
                                <span className="ml-2 px-1.5 py-0.2 bg-amber-200 text-amber-900 text-[10px] font-bold rounded">
                                  Modificado
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono">{item.cantidad}</td>
                            <td className="py-2 px-3 text-right font-mono text-gray-500">
                              {formatCurrency(v1Item?.tarifaBase || item.tarifaBase)} ({v1Item?.descuentoPct || 0}%)
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-gray-900 dark:text-white">
                              {formatCurrency(item.tarifaBase)} ({item.descuentoPct}%)
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-gray-500">
                              {formatCurrency(v1Item?.total || item.total)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-gray-900 dark:text-white">
                              {formatCurrency(item.total)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              {diff === 0 ? (
                                <span className="text-gray-400 font-mono text-[11px]">—</span>
                              ) : diff < 0 ? (
                                <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">
                                  {formatCurrency(diff)}
                                </span>
                              ) : (
                                <span className="font-bold text-red-600 dark:text-red-400 font-mono text-[11px]">
                                  +{formatCurrency(diff)}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Botones de Aprobación / Rechazo desde el Modal */}
              <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setComparingProforma(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cerrar comparador
                </button>

                {isPendingVb && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const pf = comparingProforma;
                        setComparingProforma(null);
                        setRejectingProforma(pf);
                        setRejectionReason('Tarifa');
                        setRejectionObservations('');
                      }}
                      className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300 font-bold text-xs rounded-xl border border-red-200 dark:border-red-900/50 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Rechazar versión {vTargetNum}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const pf = comparingProforma;
                        setComparingProforma(null);
                        setApprovingProforma(pf);
                      }}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Aprobar versión {vTargetNum} (V°B° jefatura)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL: VISTA PREVIA DE EVIDENCIA DE RECHAZO DEL CLIENTE                   */}
      {/* ========================================================================= */}
      {previewEvidencia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full border border-purple-200 dark:border-purple-800/60 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header del Modal */}
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-white/10 bg-purple-50/70 dark:bg-purple-950/40">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900 dark:text-white leading-tight">
                    Evidencia de Rechazo del Cliente
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                    Proforma {previewEvidencia.proformaId} • {previewEvidencia.cliente}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvidencia(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contenido */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Información resumida */}
              <div className="p-3 bg-purple-50/50 dark:bg-purple-950/20 rounded-xl border border-purple-100 dark:border-purple-900/30 text-xs space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider">
                    Motivo declarado por el cliente:
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200">
                    {previewEvidencia.version}
                  </span>
                </div>
                <p className="text-gray-800 dark:text-gray-200 font-medium italic">
                  &quot;{previewEvidencia.motivo}&quot;
                </p>
              </div>

              {/* Ficha del Archivo Adjunto */}
              <div className="p-3 bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-white/10 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    Archivo adjunto registrado:
                  </span>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Verificado por Analista
                  </span>
                </div>
                <div className="flex items-center gap-3 p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-purple-100 dark:border-purple-900/40">
                  <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div className="truncate flex-1">
                    <span className="font-bold text-xs text-gray-900 dark:text-white block truncate">
                      {previewEvidencia.nombreArchivo}
                    </span>
                    <span className="text-[10px] text-gray-500 font-mono">
                      Formato {previewEvidencia.nombreArchivo.split('.').pop()?.toUpperCase() || 'DOCUMENTO'} • 348 KB
                    </span>
                  </div>
                </div>
              </div>

              {/* Vista previa: Imagen adjunta real si existe URL, o simulación visual de correo */}
              {previewEvidencia.url ? (
                <div className="border border-gray-200 dark:border-white/10 rounded-xl p-3 bg-gray-50 dark:bg-slate-950/60 flex flex-col items-center justify-center shadow-inner">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewEvidencia.url}
                    alt={previewEvidencia.nombreArchivo}
                    className="max-h-72 w-auto rounded-lg border border-gray-200 dark:border-white/10 object-contain shadow-xs"
                  />
                </div>
              ) : (
                <div className="border border-gray-200 dark:border-white/10 rounded-xl p-3.5 bg-white dark:bg-slate-900 space-y-2.5 text-xs shadow-inner">
                  <div className="text-[11px] border-b border-gray-100 dark:border-white/10 pb-2 space-y-1 text-gray-600 dark:text-gray-400">
                    <div className="flex gap-2">
                      <strong className="text-gray-700 dark:text-gray-300 w-14 shrink-0">De:</strong>
                      <span className="truncate">notificaciones@cliente.cl &lt;operaciones@{previewEvidencia.cliente.toLowerCase().replace(/[^a-z0-9]/g, '')}.cl&gt;</span>
                    </div>
                    <div className="flex gap-2">
                      <strong className="text-gray-700 dark:text-gray-300 w-14 shrink-0">Para:</strong>
                      <span>facturacion.especial@starken.cl</span>
                    </div>
                    <div className="flex gap-2">
                      <strong className="text-gray-700 dark:text-gray-300 w-14 shrink-0">Asunto:</strong>
                      <span className="font-semibold text-gray-900 dark:text-gray-100">
                        Rechazo formal de Proforma {previewEvidencia.proformaId} - Solicitud de corrección
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-gray-700 dark:text-gray-300 space-y-2 pt-1 leading-relaxed">
                    <p>Estimado equipo de Facturación Especial Starken,</p>
                    <p>
                      Revisada la versión emitida de la proforma <strong>{previewEvidencia.proformaId}</strong> para <strong>{previewEvidencia.cliente}</strong>, informamos que no se encuentra autorizada debido a:
                    </p>
                    <blockquote className="p-2.5 bg-purple-50/70 dark:bg-purple-950/30 rounded-lg border-l-2 border-purple-500 text-purple-950 dark:text-purple-200 italic">
                      &quot;{previewEvidencia.motivo}&quot;
                    </blockquote>
                    <p>
                      Adjuntamos el presente comprobante con las mediciones y registros validados por nuestro equipo de logística para proceder con la versión corregida.
                    </p>
                    <p className="text-gray-500 text-[10px] pt-1">
                      Saludos cordiales,<br />
                      Área de Operaciones &amp; Control de Facturación<br />
                      {previewEvidencia.cliente}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Footer con acciones */}
            <div className="p-4 bg-gray-50 dark:bg-slate-800/60 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-3">
              <span className="text-[11px] text-gray-500 font-mono">
                {previewEvidencia.nombreArchivo}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewEvidencia(null)}
                  className="px-3 py-1.5 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    showToast(
                      `Descargando documento de respaldo: ${previewEvidencia.nombreArchivo}`,
                      'info',
                      3500,
                      'Descarga de Evidencia'
                    );
                    setPreviewEvidencia(null);
                  }}
                  className="px-3.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar evidencia</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CONFIRMACIÓN PARA CASTIGAR OF (MARCAR COMO NO FACTURABLE)          */}
      {/* ========================================================================= */}
      {punishingProforma && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/50 p-5 max-w-lg w-full max-h-[95vh] overflow-y-auto shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-gray-900 dark:text-white">
                    ¿Estás seguro de castigar esta OF?
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    La OF quedará marcada con estado interno <strong className="text-rose-700 dark:text-rose-400">No facturable</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPunishingProforma(null);
                  setCastigoEvidenciaFile(null);
                  setCastigoEvidenciaPreviewUrl(null);
                }}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resumen de la OF */}
            <div className="p-3 bg-gray-50/90 dark:bg-slate-800/60 border border-gray-200/80 dark:border-white/10 rounded-xl space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-bold">ID Proforma / OF:</span>
                <span className="font-mono font-bold text-purple-700 dark:text-purple-300">
                  {punishingProforma.id}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-bold">Cliente / razón social:</span>
                <span className="font-bold text-gray-900 dark:text-white text-right">
                  {punishingProforma.cliente}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-bold">Tipo de servicio:</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {punishingProforma.tipoServicio || 'Otro'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500 dark:text-gray-400 font-bold">Periodo de entrega:</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {punishingProforma.periodoEntregaOF || 'Agosto 2026 (Quincena 1)'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-gray-200/80 dark:border-white/10">
                <span className="text-gray-500 dark:text-gray-400 font-bold">Monto:</span>
                <span className="font-mono font-black text-gray-900 dark:text-white">
                  {punishingProforma.montoFormatted || formatCurrency(punishingProforma.monto)}
                </span>
              </div>
            </div>

            {/* Input opcional para adjuntar screenshot o imagen de respaldo */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                Screenshot o imagen de respaldo (opcional):
              </label>

              {castigoEvidenciaFile ? (
                <div className="p-2.5 bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 truncate min-w-0">
                      <ImageIcon className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                        {castigoEvidenciaFile.name}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0">
                        ({(castigoEvidenciaFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCastigoEvidenciaFile(null);
                        setCastigoEvidenciaPreviewUrl(null);
                      }}
                      className="p-1 text-gray-400 hover:text-rose-600 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      title="Quitar imagen"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {castigoEvidenciaPreviewUrl && (
                    <div className="rounded-lg overflow-hidden border border-rose-200/70 dark:border-rose-900/50 bg-white dark:bg-slate-900 flex items-center justify-center p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={castigoEvidenciaPreviewUrl}
                        alt="Vista previa de respaldo"
                        className="max-h-36 w-auto rounded object-contain"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-1.5 p-4 bg-gray-50 dark:bg-slate-800/60 border border-dashed border-gray-300 dark:border-white/20 hover:border-rose-400 dark:hover:border-rose-500 rounded-xl cursor-pointer transition-colors group">
                  <div className="flex items-center gap-2">
                    <Upload className="w-4 h-4 text-gray-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" />
                    <span className="text-xs text-gray-600 dark:text-gray-300 group-hover:text-rose-700 dark:group-hover:text-rose-300 font-semibold">
                      Adjuntar screenshot o imagen de respaldo
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-400 dark:text-gray-500">
                    PNG, JPG, JPEG o WEBP
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setCastigoEvidenciaFile(file);
                        setCastigoEvidenciaPreviewUrl(URL.createObjectURL(file));
                      }
                    }}
                  />
                </label>
              )}
            </div>

            {/* Botones de acción */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setPunishingProforma(null);
                  setCastigoEvidenciaFile(null);
                  setCastigoEvidenciaPreviewUrl(null);
                }}
                className="px-4 py-2 border border-gray-300 dark:border-white/15 hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmCastigarOF}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Sí, castigar OF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
