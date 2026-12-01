'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  CheckSquare,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  ChevronDown,
  ChevronUp,
  FileText,
  X,
  Check,
  Sparkles,
  RotateCcw,
  AlertTriangle,
  Layers,
  ArrowRight,
  GitCompare,
  User,
  Building2,
  Calendar,
  DollarSign,
  ShieldCheck,
  MessageSquare,
  Eye,
  Info,
  SlidersHorizontal,
  Upload,
  Paperclip,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { MOCK_PROFORMAS, MOCK_AUDIT, MOCK_EXECUTIVES } from '@/lib/mock-data';
import { Proforma } from '@/lib/types';
import { formatCurrency, cn } from '@/lib/utils';
import { CustomSelect } from '@/components/ui/CustomSelect';

type FilterTab = 'pendientes' | 'autorizadas' | 'devueltas';

export default function AprobacionesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [proformas, setProformas] = useState<Proforma[]>(MOCK_PROFORMAS);
  const [activeTab, setActiveTab] = useState<FilterTab>('pendientes');
  const [searchTerm, setSearchTerm] = useState('');

  // Estado para filas expandidas en la tabla de aprobaciones
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(new Set());

  const scrollToExpandedRow = (id: string) => {
    setTimeout(() => {
      const expEl = document.getElementById(`aprobaciones-expanded-row-${id}`);
      const parentEl = document.getElementById(`aprobaciones-row-${id}`);
      if (!expEl) return;

      const expRect = expEl.getBoundingClientRect();
      const parentRect = parentEl ? parentEl.getBoundingClientRect() : expRect;
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const bottomPadding = 56;
      const topbarMargin = 85;

      if (parentRect.top < topbarMargin) {
        const targetY = window.scrollY + parentRect.top - topbarMargin;
        window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
      } else if (expRect.bottom > viewportHeight - bottomPadding) {
        const scrollNeeded = expRect.bottom - viewportHeight + bottomPadding;
        const newParentTop = parentRect.top - scrollNeeded;

        if (newParentTop >= topbarMargin) {
          window.scrollBy({ top: scrollNeeded, behavior: 'smooth' });
        } else {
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

  // Simulación de descarga de proforma
  const handleDescargarProforma = (proforma: Proforma) => {
    showToast(
      `Generando documento de proforma ${proforma.id} (${proforma.versionActual || 'v1'}). Descarga completada.`,
      'info',
      4000,
      'Descarga de Proforma'
    );
  };

  // Modal de Comparador de Versiones (Diff Visual v1 vs v2)
  const [comparingProforma, setComparingProforma] = useState<Proforma | null>(null);

  // Modal para Devolver / Rechazar versión V2 con motivo
  const [rejectingProforma, setRejectingProforma] = useState<Proforma | null>(null);
  const [rejectionReason, setRejectionReason] = useState('Tarifa');
  const [rejectionObservations, setRejectionObservations] = useState('');

  // Modal para Doble Validación de Aprobación (Aceptar Proforma)
  const [approvingProforma, setApprovingProforma] = useState<Proforma | null>(null);
  const [jefaturaAutoriza, setJefaturaAutoriza] = useState('');
  const [evidenciaFile, setEvidenciaFile] = useState<File | null>(null);

  // Modal para Ver Evidencia de Rechazo Adjunta
  const [previewEvidencia, setPreviewEvidencia] = useState<{
    proformaId: string;
    cliente: string;
    version: string;
    motivo: string;
    nombreArchivo: string;
    url?: string;
  } | null>(null);

  // Proformas que tienen version 2 o requieren supervisión
  const filteredProformas = useMemo(() => {
    return proformas.filter((p) => {
      const isPending = p.estadoSupervision === 'Pendiente_Autorizacion' || p.estado === 'Pendiente de validación';
      const isAuthorized = p.estadoSupervision === 'Autorizada' || p.estado === 'Aprobada por Cliente' || p.estado === 'Facturado';
      const isReturned = p.estadoSupervision === 'Devuelta_Analista' || p.estado === 'Derivada a KAM' || p.estado === 'Rechazada' || p.estado === 'Rechazada v1' || p.estado === 'Rechazada v2' || p.estadoComercial === 'Rechazada_Cliente';

      if (activeTab === 'pendientes' && !isPending) return false;
      if (activeTab === 'autorizadas' && !isAuthorized) return false;
      if (activeTab === 'devueltas' && !isReturned) return false;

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
  }, [proformas, activeTab, searchTerm]);

  // Contadores para badges
  const pendingCount = useMemo(
    () => proformas.filter((p) => p.estadoSupervision === 'Pendiente_Autorizacion' || p.estado === 'Pendiente de validación').length,
    [proformas]
  );

  // HANDLER: Aprobar Proforma Versión 2 (V°B° Jefatura)
  const handleAprobarV2 = (proformaId: string) => {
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
                fechaAprobacion: nowStr,
              }
              : h
          );

          return {
            ...p,
            estadoSupervision: 'Autorizada',
            estado: 'Pendiente', // Lista para reenvío formal al cliente
            fechaAprobacion: nowStr,
            historialVersiones: updatedHist,
          };
        }
        return p;
      })
    );

    // Registrar evento de auditoría
    MOCK_AUDIT.unshift({
      id: `a-${Date.now()}`,
      ts: nowStr,
      fechaHora: nowStr,
      usuario: user?.name || 'Carlos Muñoz',
      rol: 'Jefatura',
      accion: 'Aprobación',
      recurso: proformaId,
      objetoAfectado: `${target.cliente} (${target.id})`,
      estadoAnterior: 'Pendiente_Autorizacion (v2)',
      estadoNuevo: 'Autorizada (V°B° Jefatura concedido)',
      version: target.versionActual || 'v2',
      motivoObservaciones: `V°B° concedido por ${user?.name || 'Carlos Muñoz'}. Lista para reenvío y validación comercial del cliente.`,
      ip: '10.0.2.12',
    });

    showToast(
      `Proforma ${proformaId} (Versión 2) aprobada exitosamente. V°B° concedido para reenvío al cliente.`,
      'success',
      5500,
      'V°B° Jefatura Otorgado'
    );

    setComparingProforma(null);
  };

  // HANDLER: Rechazar / Devolver Proforma V2 con Motivo
  const handleConfirmRechazoV2 = (e: React.FormEvent) => {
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
      estadoAnterior: 'Pendiente_Autorizacion (v2)',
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
    setComparingProforma(null);
  };

  // Obtener fecha de resolución (Aprobación o Rechazo según la sección)
  const getApprovalOrResolutionDate = (proforma: Proforma) => {
    const lastVersion = proforma.historialVersiones?.[proforma.historialVersiones.length - 1];

    if (activeTab === 'autorizadas') {
      return (
        lastVersion?.fechaSupervision ||
        lastVersion?.fechaAprobacion ||
        proforma.fechaFacturacion ||
        (lastVersion?.fechaCreacion ? `${lastVersion.fechaCreacion.split(' ')[0]} 14:15` : proforma.fecha)
      );
    }

    if (activeTab === 'devueltas') {
      return (
        lastVersion?.fechaSupervision ||
        lastVersion?.fechaRechazo ||
        (lastVersion?.fechaCreacion ? `${lastVersion.fechaCreacion.split(' ')[0]} 18:30` : proforma.fecha)
      );
    }

    return null;
  };

  const totalColumns = activeTab === 'autorizadas' ? 7 : 6;

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/70 dark:bg-slate-900/70 p-5 rounded-2xl border border-purple-100 dark:border-white/10 shadow-xs backdrop-blur-md">
        <div className="flex items-start gap-3">
          <CheckSquare className="w-7 h-7 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Aprobación / Rechazo de Proformas y Control de Versiones
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
              Supervisa las versiones de las proformas tras el rechazo del cliente, los cambios entre versiones y permite dar V°B.
            </p>
          </div>
        </div>

        {/* Resumen Superior */}
        <div className="flex items-center gap-3">
          <div className="text-right px-4 py-2 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl">
            <div className="text-[11px] font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider">
              Pendientes V°B° (v2)
            </div>
            <div className="text-xl font-black text-amber-700 dark:text-amber-300">
              {pendingCount}
            </div>
          </div>
          <div className="text-right px-4 py-2 bg-purple-50/80 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/40 rounded-xl">
            <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Total Proformas
            </div>
            <div className="text-xl font-bold text-purple-900 dark:text-purple-200">
              {proformas.length}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs y Filtros */}
      <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-purple-100/80 dark:border-white/10 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-gray-100/80 dark:bg-slate-800/80 rounded-xl overflow-x-auto shrink-0">
            <button
              onClick={() => setActiveTab('pendientes')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${activeTab === 'pendientes'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
                }`}
            >
              <span>Pendientes V°B°</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-400 text-amber-950 text-[10px] font-extrabold rounded-full">
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('autorizadas')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer shrink-0 ${activeTab === 'autorizadas'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
                }`}
            >
              Autorizadas por jefatura
            </button>
            <button
              onClick={() => setActiveTab('devueltas')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer shrink-0 ${activeTab === 'devueltas'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
                }`}
            >
              Rechazadas / derivadas
            </button>
          </div>

          {/* Input de Búsqueda (subido al lugar del dropdown de ejecutivo) */}
          <div className="relative w-full lg:w-96 min-w-[280px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por ID Proforma (PF-...), Cliente, RUT o motivo..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl focus:border-purple-600 outline-none shadow-2xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5 rounded-full hover:bg-gray-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                title="Borrar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabla de Proformas para Aprobación V2 */}
      <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-100/90 dark:border-white/10 overflow-hidden shadow-xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full table-fixed text-left border-collapse text-xs">
            <colgroup>
              {activeTab === 'pendientes' && (
                <>
                  <col className="w-[16%]" />
                  <col className="w-[24%]" />
                  <col className="w-[16%]" />
                  <col className="w-[16%]" />
                  <col className="w-[13%]" />
                  <col className="w-[15%]" />
                </>
              )}
              {activeTab === 'autorizadas' && (
                <>
                  <col className="w-[14%]" />
                  <col className="w-[22%]" />
                  <col className="w-[14%]" />
                  <col className="w-[15%]" />
                  <col className="w-[14%]" />
                  <col className="w-[10%]" />
                  <col className="w-[11%]" />
                </>
              )}
              {activeTab === 'devueltas' && (
                <>
                  <col className="w-[16%]" />
                  <col className="w-[24%]" />
                  <col className="w-[15%]" />
                  <col className="w-[16%]" />
                  <col className="w-[16%]" />
                  <col className="w-[13%]" />
                </>
              )}
            </colgroup>
            <thead>
              <tr className="bg-purple-50/60 dark:bg-purple-950/40 border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-gray-600 dark:text-gray-400">
                <th className="py-3.5 px-4">ID proforma</th>
                <th className="py-3.5 px-3">Nombre o razón social</th>
                <th className="py-3.5 px-3">Fecha y hora última versión</th>
                {activeTab !== 'pendientes' && (
                  <th className="py-3.5 px-3">
                    {activeTab === 'autorizadas' ? 'Fecha y hora de aprobación' : 'Fecha y hora de rechazo'}
                  </th>
                )}
                <th className="py-3.5 px-3">Analista responsable</th>
                <th className="py-3.5 px-3 text-right">Monto actual</th>
                {activeTab !== 'devueltas' && (
                  <th className="py-3.5 px-3 text-center">Acciones</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-xs text-gray-700 dark:text-gray-300">
              {filteredProformas.length === 0 ? (
                <tr>
                  <td colSpan={totalColumns} className="text-center py-12 text-gray-500">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                      No hay solicitudes de aprobación bajo los filtros seleccionados
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Todas las proformas que requieren V°B° están al día.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredProformas.map((proforma) => {
                  const isV2OrMore = (proforma.historialVersiones?.length || 1) >= 2 || proforma.versionActual === 'v2' || proforma.versionActual === 'v3';
                  const isPendingVb = proforma.estadoSupervision === 'Pendiente_Autorizacion' || proforma.estado === 'Pendiente de validación';
                  const lastVersion = proforma.historialVersiones?.[proforma.historialVersiones.length - 1];
                  const prevVersion = proforma.historialVersiones?.[0];
                  const docEvidenciaNombre = proforma.respaldoCorreo || (prevVersion?.respaldoCorreoUrl ? prevVersion.respaldoCorreoUrl.split('/').pop() : null);
                  const isExpanded = expandedRowIds.has(proforma.id);

                  return (
                    <React.Fragment key={proforma.id}>
                      <tr
                        id={`aprobaciones-row-${proforma.id}`}
                        onClick={activeTab === 'devueltas' ? () => toggleRowExpanded(proforma.id) : undefined}
                        className={cn(
                          'transition-colors',
                          activeTab === 'devueltas' && 'cursor-pointer',
                          isExpanded
                            ? 'bg-purple-100/75 dark:bg-purple-950/60'
                            : isPendingVb
                              ? 'bg-amber-50/25 dark:bg-amber-950/10 hover:bg-purple-50/40 dark:hover:bg-purple-950/20'
                              : 'hover:bg-purple-50/40 dark:hover:bg-purple-950/20'
                        )}
                        title={activeTab === 'devueltas' ? 'Haz clic en la fila para ver detalles, observaciones y motivo de rechazo' : undefined}
                      >
                        {/* Proforma ID */}
                        <td
                          className={cn(
                            'py-3.5 px-4 align-middle',
                            isExpanded && 'border-l-4 border-l-purple-600 border-t-2 border-t-purple-400 dark:border-t-purple-500'
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-xs text-purple-700 dark:text-purple-300">
                                {proforma.id}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 uppercase">
                                {proforma.versionActual || 'v1'}
                              </span>
                              {activeTab === 'devueltas' && (
                                <ChevronDown
                                  className={cn(
                                    'w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ml-1',
                                    isExpanded && 'rotate-180 text-purple-600 dark:text-purple-300'
                                  )}
                                />
                              )}
                            </div>
                            {isPendingVb ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 animate-pulse">
                                <span>⚡ Requiere V°B°</span>
                              </span>
                            ) : proforma.estadoSupervision === 'Autorizada' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Autorizada</span>
                              </span>
                            ) : proforma.estadoSupervision === 'Devuelta_Analista' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                <RotateCcw className="w-3 h-3" />
                                <span>Devuelta</span>
                              </span>
                            ) : null}
                          </div>
                        </td>

                        {/* Nombre o razón social */}
                        <td
                          className={cn(
                            'py-3.5 px-3 align-middle',
                            isExpanded && 'border-t-2 border-t-purple-400 dark:border-t-purple-500'
                          )}
                        >
                          <div className="font-bold text-gray-900 dark:text-white leading-tight truncate" title={proforma.cliente}>
                            {proforma.cliente}
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 font-mono truncate mt-0.5">
                            RUT: {proforma.rut} {proforma.cuentaCorrienteNombre ? `• ${proforma.cuentaCorrienteNombre}` : ''}
                          </div>
                        </td>

                        {/* Fecha y hora última versión */}
                        <td
                          className={cn(
                            'py-3.5 px-3 align-middle',
                            isExpanded && 'border-t-2 border-t-purple-400 dark:border-t-purple-500'
                          )}
                        >
                          <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-mono text-[11px]">
                            <Clock className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <span>{lastVersion?.fechaCreacion || proforma.fecha}</span>
                          </div>
                        </td>

                        {/* Fecha y hora de aprobación / rechazo (exceptuando pendientes) */}
                        {activeTab !== 'pendientes' && (
                          <td
                            className={cn(
                              'py-3.5 px-3 align-middle',
                              isExpanded && 'border-t-2 border-t-purple-400 dark:border-t-purple-500'
                            )}
                          >
                            <div
                              className={cn(
                                'flex items-center gap-1.5 font-mono text-[11px]',
                                activeTab === 'autorizadas'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : 'text-rose-700 dark:text-rose-400'
                              )}
                            >
                              {activeTab === 'autorizadas' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                              )}
                              <span>{getApprovalOrResolutionDate(proforma)}</span>
                            </div>
                          </td>
                        )}

                        {/* Analista responsable */}
                        <td
                          className={cn(
                            'py-3.5 px-3 align-middle',
                            isExpanded && 'border-t-2 border-t-purple-400 dark:border-t-purple-500'
                          )}
                        >
                          <div className="flex items-center gap-1.5 text-gray-900 dark:text-gray-100 font-medium truncate">
                            <div className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {(proforma.ejecutivoNombre || 'Ana Valenzuela').slice(0, 1)}
                            </div>
                            <span className="truncate">{proforma.ejecutivoNombre || 'Ana Valenzuela'}</span>
                          </div>
                        </td>

                        {/* Monto actual */}
                        <td
                          className={cn(
                            'py-3.5 px-3 align-middle text-right',
                            isExpanded && 'border-t-2 border-t-purple-400 dark:border-t-purple-500',
                            isExpanded && activeTab === 'devueltas' && 'border-r-2 border-r-purple-300 dark:border-r-purple-700/50'
                          )}
                        >
                          <div className="font-black text-xs text-gray-900 dark:text-white">
                            {proforma.montoFormatted}
                          </div>
                          {isV2OrMore && prevVersion && prevVersion.monto !== proforma.monto && (
                            <div className="text-[10px] text-gray-400 line-through">
                              {formatCurrency(prevVersion.monto)}
                            </div>
                          )}
                        </td>

                        {/* Acciones (solo iconos según especificación; oculto en pestaña rechazadas y derivadas) */}
                        {activeTab !== 'devueltas' && (
                          <td
                            className={cn(
                              'py-3.5 px-3 align-middle text-center',
                              isExpanded && 'border-t-2 border-t-purple-400 dark:border-t-purple-500 border-r-2 border-r-purple-300 dark:border-r-purple-700/50'
                            )}
                          >
                            <div className="inline-flex items-center justify-center gap-1">
                              {/* 1. Icono Derivadas / Comparar Versiones (Diff) */}
                              <button
                                type="button"
                                onClick={() => setComparingProforma(proforma)}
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
                                    setRejectingProforma(proforma);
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
                                  onClick={() => setApprovingProforma(proforma)}
                                  className="p-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/80 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer shadow-2xs"
                                  title="Aprobar V2 (Otorgar V°B° de Jefatura)"
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>
                              )}

                              {/* 4. Icono Descarga */}
                              <button
                                type="button"
                                onClick={() => handleDescargarProforma(proforma)}
                                className="p-1.5 rounded-lg border border-purple-200/80 dark:border-purple-800/60 bg-purple-100/80 hover:bg-purple-700 dark:bg-purple-950/60 dark:hover:bg-purple-600 text-purple-700 hover:text-white dark:text-purple-300 dark:hover:text-white transition-all cursor-pointer shadow-2xs group"
                                title="Descargar proforma (PDF / Excel)"
                              >
                                <Download className="w-3.5 h-3.5 transition-colors" />
                              </button>

                              {/* 5. Icono Chevron para desplegar información extendida */}
                              <button
                                type="button"
                                onClick={() => toggleRowExpanded(proforma.id)}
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
                        )}
                      </tr>

                      {/* Fila expandible con el resto de la información */}
                      {isExpanded && (
                        <tr id={`aprobaciones-expanded-row-${proforma.id}`} className="bg-purple-50/90 dark:bg-purple-950/45 transition-colors">
                          <td colSpan={totalColumns} className="py-4 px-4 sm:px-6 border-b-2 border-b-purple-400 dark:border-b-purple-500 border-l-4 border-l-purple-600 border-r-2 border-r-purple-300 dark:border-r-purple-700/50 shadow-inner">
                            <div className="space-y-3.5 max-w-6xl animate-in fade-in slide-in-from-top-1 duration-150 p-4 bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200/90 dark:border-purple-800/60 shadow-xs">
                              {/* Alertas y Observaciones de Elaboración */}
                              {proforma.alertasElaboracion && proforma.alertasElaboracion.length > 0 && (
                                <div className="p-3 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 rounded-xl space-y-1">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span>Alertas y Observaciones de Elaboración:</span>
                                  </div>
                                  <div className="space-y-0.5 pl-5">
                                    {proforma.alertasElaboracion.map((alerta, idx) => (
                                      <p key={idx} className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed">
                                        • {alerta}
                                      </p>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Resumen de Rechazo en Versión 1 */}
                              {(isV2OrMore || Boolean(proforma.motivoRechazoPrincipal)) && (
                                <div className="p-3 bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 rounded-xl text-xs space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                                      <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                      <span>MOTIVO RECHAZO EN VERSIÓN 1 (CLIENTE):</span>
                                    </span>
                                    <span className="text-[10px] font-mono text-gray-500 dark:text-gray-400">
                                      Monto anterior:{' '}
                                      <strong className="text-gray-700 dark:text-gray-300">
                                        {formatCurrency(prevVersion?.monto || (proforma.monto ? proforma.monto * 1.05 : 6800000))}
                                      </strong>
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-gray-700 dark:text-gray-300 italic pl-5 bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-purple-100/60 dark:border-white/5">
                                    &quot;{prevVersion?.motivo || proforma.motivoRechazoPrincipal || 'Diferencia en medidas / medidas de SKUs volumétricos'}&quot;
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
                                                proformaId: proforma.id,
                                                cliente: proforma.cliente,
                                                version: prevVersion?.version?.toUpperCase() || 'V1',
                                                motivo: prevVersion?.motivo || proforma.motivoRechazoPrincipal || 'Diferencia en medidas / medidas de SKUs volumétricos',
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

                              {/* Detalles complementarios */}
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                                <div className="p-2.5 bg-white/70 dark:bg-slate-900/50 rounded-xl border border-gray-100 dark:border-white/5">
                                  <span className="text-[10px] text-gray-500 block uppercase font-bold">Tipo de acuerdo:</span>
                                  <span className="text-gray-800 dark:text-gray-200 font-semibold">{proforma.tipoAcuerdo || 'Acuerdo comercial estándar'}</span>
                                </div>
                                <div className="p-2.5 bg-white/70 dark:bg-slate-900/50 rounded-xl border border-gray-100 dark:border-white/5">
                                  <span className="text-[10px] text-gray-500 block uppercase font-bold">Cuenta corriente:</span>
                                  <span className="text-gray-800 dark:text-gray-200 font-mono font-semibold">{proforma.cuentaCorrienteNombre || proforma.cuentaCorrienteId || 'Cuenta principal'}</span>
                                </div>
                                <div className="p-2.5 bg-white/70 dark:bg-slate-900/50 rounded-xl border border-gray-100 dark:border-white/5">
                                  <span className="text-[10px] text-gray-500 block uppercase font-bold">Estado de supervisión:</span>
                                  <span className="font-semibold text-purple-700 dark:text-purple-300">
                                    {proforma.estadoSupervision === 'Autorizada'
                                      ? `Autorizada por ${lastVersion?.aprobadoPorSupervisor || 'Jefatura'} (${lastVersion?.fechaSupervision || 'Reciente'})`
                                      : proforma.estadoSupervision === 'Devuelta_Analista'
                                        ? `Devuelta al analista (${lastVersion?.motivo || 'Observaciones'})`
                                        : 'Pendiente de autorización / V°B°'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: COMPARADOR DE VERSIONES (DIFF VISUAL v1 vs v2)                     */}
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
                  onClick={() => setComparingProforma(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 cursor-pointer"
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
                  onClick={() => setComparingProforma(null)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cerrar comparador
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setRejectingProforma(comparingProforma);
                      setRejectionReason('Tarifa');
                      setRejectionObservations('');
                    }}
                    className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300 font-bold text-xs rounded-xl border border-red-200 dark:border-red-900/50 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Rechazar versión {vTargetNum}</span>
                  </button>

                  <button
                    onClick={() => setApprovingProforma(comparingProforma)}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Aprobar versión {vTargetNum} (V°B° jefatura)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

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
                  <span className="text-gray-500 dark:text-gray-400 font-bold">ID Proforma:</span>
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
                    handleAprobarV2(approvingProforma.id);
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

            {/* Ficha resumen con los datos requeridos: ID, Cliente y Analista */}
            <div className="p-3 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 dark:text-gray-400 font-bold">ID Proforma:</span>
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

            <form onSubmit={handleConfirmRechazoV2} className="space-y-3">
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

              {/* Simulación visual del correo/documento de rechazo recibido */}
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
    </div>
  );
}
