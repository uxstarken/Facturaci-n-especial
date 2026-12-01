'use client';

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Paperclip,
  User,
} from 'lucide-react';
import { Proforma, VersionHistoryItem } from '@/lib/types';
import { cn, formatCurrency } from '@/lib/utils';

export interface PreviewEvidenciaData {
  proformaId: string;
  cliente: string;
  version: string;
  motivo: string;
  nombreArchivo: string;
  url?: string;
}

interface ProformaVersionsExpandedPanelProps {
  proforma: Proforma;
  showObservacionFacturacion?: boolean;
  onDownloadVersion: (proforma: Proforma, versionLabel: string) => void;
  onPreviewEvidencia: (data: PreviewEvidenciaData) => void;
  onDownloadEvidencia: (nombreArchivo: string) => void;
}

function getVersionOrder(v: VersionHistoryItem): number {
  if (typeof v.numeroVersion === 'number') return v.numeroVersion;
  const parsed = parseInt(String(v.version).replace(/\D/g, ''), 10);
  return Number.isNaN(parsed) ? 1 : parsed;
}

export function ProformaVersionsExpandedPanel({
  proforma,
  showObservacionFacturacion = false,
  onDownloadVersion,
  onPreviewEvidencia,
  onDownloadEvidencia,
}: ProformaVersionsExpandedPanelProps) {
  const isPendingVb =
    proforma.estadoSupervision === 'Pendiente_Autorizacion' ||
    proforma.estado === 'Pendiente de validación';

  // Construir lista cronológica de versiones (V1 izquierda -> V2/V3 derecha)
  const sortedVersions: VersionHistoryItem[] = React.useMemo(() => {
    const raw = [...(proforma.historialVersiones || [])].sort(
      (a, b) => getVersionOrder(a) - getVersionOrder(b)
    );

    if (raw.length === 0) {
      return [
        {
          version: proforma.versionActual || 'v1',
          numeroVersion: 1,
          fechaCreacion: proforma.fecha,
          usuarioResponsable: proforma.ejecutivoNombre || 'Ana Valenzuela',
          monto: proforma.monto,
          motivo: proforma.motivoRechazoPrincipal,
          respaldoCorreoUrl: proforma.respaldoCorreo,
          estadoSupervision: proforma.estadoSupervision,
        },
      ];
    }

    // Si versionActual es superior a la última versión registrada en historial, sintetizar la actual
    const actualNum = parseInt(String(proforma.versionActual || 'v1').replace(/\D/g, ''), 10) || 1;
    const lastNum = getVersionOrder(raw[raw.length - 1]);
    if (actualNum > lastNum) {
      raw.push({
        version: proforma.versionActual || (`v${actualNum}` as 'v1' | 'v2' | 'v3'),
        numeroVersion: actualNum,
        fechaCreacion: proforma.fecha,
        usuarioResponsable: proforma.ejecutivoNombre || 'Ana Valenzuela',
        monto: proforma.monto,
        estadoSupervision: proforma.estadoSupervision,
        observaciones: 'Versión recalculada con ajustes aplicados respecto a la versión anterior.',
      });
    }

    return raw;
  }, [proforma]);

  const lastVersion = sortedVersions[sortedVersions.length - 1];
  const hasMultipleVersions = sortedVersions.length > 1;
  const gridColsClass =
    sortedVersions.length >= 3
      ? 'grid-cols-1 lg:grid-cols-3'
      : sortedVersions.length === 2
        ? 'grid-cols-1 lg:grid-cols-2'
        : 'grid-cols-1';

  return (
    <div className="space-y-3.5 max-w-6xl animate-in fade-in slide-in-from-top-1 duration-150 p-4 bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-purple-200/90 dark:border-purple-800/60 shadow-xs">
      {/* 1. Barra Superior del Desplegable (Detalle / Estado) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white/90 dark:bg-slate-900/90 rounded-xl border border-purple-100 dark:border-white/10 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
            Información y detalle de {proforma.id}:
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 uppercase">
            {hasMultipleVersions
              ? `${sortedVersions.length} versiones (${sortedVersions.map((v) => v.version.toUpperCase()).join(' → ')})`
              : (proforma.versionActual || 'v1').toUpperCase()}
          </span>
          {isPendingVb ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 animate-pulse">
              ⚡ Requiere V°B°
            </span>
          ) : (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                proforma.estado.includes('Aprobada') || proforma.estado === 'Facturado'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-300'
              }`}
            >
              {proforma.estado}
            </span>
          )}
          {proforma.castigada && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 shadow-2xs">
              <Ban className="w-3 h-3 text-rose-600 dark:text-rose-400" />
              <span>{proforma.estadoFacturacion || 'No facturable'}</span>
            </span>
          )}
        </div>
        {proforma.castigada && proforma.fechaCastigo && (
          <span className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold">
            Castigada el {proforma.fechaCastigo} · {proforma.usuarioCastigo || 'Jefatura'}
          </span>
        )}
      </div>

      {/* 2. Observación de facturación (solo cuando se despliega desde Pendientes por facturar) */}
      {showObservacionFacturacion && (
        <div className="p-3 bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 rounded-xl space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900 dark:text-sky-300">
            <AlertCircle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Observación:</span>
          </div>
          <p className="text-xs text-sky-900/90 dark:text-sky-200/90 leading-relaxed pl-5">
            {proforma.observacionFacturacion ||
              proforma.motivoRechazoPrincipal ||
              'OF entregada conforme a finanzas; en espera de emisión de factura en SAP.'}
          </p>
        </div>
      )}

      {/* 3. Respaldo de castigo de OF (si fue castigada y se adjuntó imagen de respaldo) */}
      {proforma.castigada && proforma.evidenciaCastigoNombre && (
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
                {proforma.evidenciaCastigoNombre}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onPreviewEvidencia({
                proformaId: proforma.id,
                cliente: proforma.cliente,
                version: (proforma.versionActual || 'v1').toUpperCase(),
                motivo: 'OF castigada por Jefatura — Estado interno: No facturable',
                nombreArchivo: proforma.evidenciaCastigoNombre || 'respaldo_castigo.png',
                url: proforma.evidenciaCastigoUrl,
              })
            }
            className="px-3 py-1.5 bg-rose-100 hover:bg-rose-600 text-rose-700 hover:text-white dark:bg-rose-950/60 dark:hover:bg-rose-600 dark:text-rose-300 dark:hover:text-white border border-rose-200 hover:border-rose-600 dark:border-rose-800/60 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ver respaldo</span>
          </button>
        </div>
      )}

      {/* 4. Tarjetas de Versiones Lado a Lado (V1 izquierda → V2 / V3 derecha) */}
      <div className={cn('grid gap-3.5 items-stretch', gridColsClass)}>
        {sortedVersions.map((ver, index) => {
          const isLatest = index === sortedVersions.length - 1;
          const prevVer = index > 0 ? sortedVersions[index - 1] : null;
          const versionUpper = ver.version.toUpperCase();
          const montoDiff = prevVer ? ver.monto - prevVer.monto : 0;

          // Documento de evidencia para esta versión (asociado a rechazo o respaldo de V1)
          const docEvidenciaNombre =
            (ver.respaldoCorreoUrl ? ver.respaldoCorreoUrl.split('/').pop() : null) ||
            (index === 0 && (ver.fechaRechazo || !isLatest || proforma.motivoRechazoPrincipal)
              ? proforma.respaldoCorreo || null
              : null);

          const isRejectedVersion = Boolean(ver.fechaRechazo) || (!isLatest && hasMultipleVersions);

          return (
            <div
              key={ver.version}
              className={cn(
                'rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors',
                isLatest
                  ? 'bg-purple-50/35 dark:bg-purple-950/25 border-purple-300/90 dark:border-purple-700/70 shadow-2xs'
                  : 'bg-gray-50/70 dark:bg-slate-800/40 border-gray-200/90 dark:border-white/10'
              )}
            >
              <div className="space-y-3">
                {/* Encabezado de la versión + Botón Descargar versión */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-200/70 dark:border-white/10">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wide',
                        isLatest
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : 'bg-gray-200 dark:bg-slate-700 text-gray-800 dark:text-gray-200'
                      )}
                    >
                      {versionUpper}
                    </span>

                    {isLatest ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200">
                        Versión actual
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                        Rechazada por cliente
                      </span>
                    )}
                  </div>

                  {/* Botón Descargar versión específica */}
                  <button
                    type="button"
                    onClick={() => onDownloadVersion(proforma, ver.version)}
                    className="px-2.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0"
                    title={`Descargar proforma ${proforma.id} (${versionUpper})`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar {ver.version}</span>
                  </button>
                </div>

                {/* Monto, Fecha y Analista de esta versión */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-white/90 dark:bg-slate-900/70 rounded-lg border border-gray-100 dark:border-white/5">
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 uppercase font-bold block">
                      Monto {versionUpper}
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                      <span className="font-mono font-black text-sm text-gray-900 dark:text-white">
                        {formatCurrency(ver.monto)}
                      </span>
                      {prevVer && montoDiff !== 0 && (
                        <span
                          className={cn(
                            'text-[10px] font-mono font-bold px-1.5 py-0.2 rounded',
                            montoDiff < 0
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          )}
                        >
                          {montoDiff < 0 ? '-' : '+'}
                          {formatCurrency(Math.abs(montoDiff))}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 bg-white/90 dark:bg-slate-900/70 rounded-lg border border-gray-100 dark:border-white/5 space-y-1">
                    <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400 font-semibold">
                      <Calendar className="w-3 h-3 text-purple-500 shrink-0" />
                      <span className="truncate">{ver.fechaCreacion}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-gray-800 dark:text-gray-200 font-semibold">
                      <User className="w-3 h-3 text-purple-500 shrink-0" />
                      <span className="truncate">
                        {ver.usuarioResponsable || proforma.ejecutivoNombre || 'Ana Valenzuela'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Contenido específico: Versión Actual (Alertas + Ajustes/Motivo) */}
                {isLatest && (
                  <div className="space-y-2.5">
                    {/* Alertas y Observaciones de Elaboración */}
                    {proforma.alertasElaboracion && proforma.alertasElaboracion.length > 0 ? (
                      <div className="p-2.5 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 rounded-xl space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Alertas y Observaciones de Elaboración:</span>
                        </div>
                        <div className="space-y-0.5 pl-4">
                          {proforma.alertasElaboracion.map((alerta, idx) => (
                            <p key={idx} className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed">
                              • {alerta}
                            </p>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-white/80 dark:bg-slate-900/50 border border-gray-200/60 dark:border-white/5 rounded-xl text-[11px] flex items-center gap-2 text-gray-500 dark:text-gray-400">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>Sin alertas operacionales registradas para esta versión.</span>
                      </div>
                    )}

                    {/* Detalle de cambios / motivo de la versión actual (si es V2+) */}
                    {hasMultipleVersions && (ver.motivo || ver.observaciones || (ver.cambiosRealizados && ver.cambiosRealizados.length > 0)) && (
                      <div className="p-2.5 bg-white/90 dark:bg-slate-900/60 border border-purple-100 dark:border-purple-900/40 rounded-xl space-y-1.5 text-[11px]">
                        <span className="text-[10px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Layers className="w-3 h-3 text-purple-600 shrink-0" />
                          <span>Ajustes realizados en {versionUpper}:</span>
                        </span>
                        {ver.motivo && (
                          <p className="font-semibold text-gray-800 dark:text-gray-200 leading-relaxed">
                            {ver.motivo}
                          </p>
                        )}
                        {ver.observaciones && (
                          <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                            {ver.observaciones}
                          </p>
                        )}
                        {ver.cambiosRealizados && ver.cambiosRealizados.length > 0 && (
                          <ul className="space-y-0.5 pt-0.5 text-gray-700 dark:text-gray-300">
                            {ver.cambiosRealizados.map((cambio, idx) => (
                              <li key={idx} className="leading-relaxed">
                                • {cambio}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Contenido específico: Versión Anterior / Rechazada (Motivo de rechazo + Evidencia adjunta) */}
                {(isRejectedVersion || (!hasMultipleVersions && Boolean(ver.motivo || proforma.motivoRechazoPrincipal))) && (
                  <div className="p-2.5 bg-white/90 dark:bg-slate-900/70 border border-purple-100 dark:border-purple-900/40 rounded-xl text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3 h-3 text-purple-600 shrink-0" />
                        <span>Motivo rechazo en {versionUpper} (Cliente):</span>
                      </span>
                      {ver.fechaRechazo && (
                        <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400 shrink-0">
                          {ver.fechaRechazo}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-gray-700 dark:text-gray-300 italic bg-purple-50/60 dark:bg-purple-950/30 p-2 rounded-lg border border-purple-100/70 dark:border-white/5 leading-relaxed">
                      &quot;{ver.motivo || proforma.motivoRechazoPrincipal || 'Diferencia en medidas / medidas de SKUs volumétricos'}&quot;
                    </p>

                    {ver.observaciones && (
                      <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-relaxed">
                        {ver.observaciones}
                      </p>
                    )}

                    {/* Evidencia adjunta de rechazo */}
                    {docEvidenciaNombre && (
                      <div className="pt-2 border-t border-purple-100/80 dark:border-white/5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wider">
                          <span className="flex items-center gap-1.5">
                            <Paperclip className="w-3 h-3 text-purple-600 dark:text-purple-400 shrink-0" />
                            <span>Evidencia adjunta del rechazo:</span>
                          </span>
                          <span className="text-purple-700 dark:text-purple-300 font-semibold bg-purple-100 dark:bg-purple-900/50 px-2 py-0.5 rounded-full text-[10px]">
                            1 adjunto
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <div className="flex-1 flex items-center gap-2 px-2.5 py-1.5 bg-gray-50/90 dark:bg-slate-900/90 border border-purple-200/80 dark:border-purple-800/60 rounded-lg text-xs min-w-0">
                            <div className="w-6 h-6 rounded-md bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                              <FileText className="w-3.5 h-3.5" />
                            </div>
                            <div className="truncate min-w-0 flex-1">
                              <span className="font-bold text-[11px] text-gray-900 dark:text-gray-100 truncate block">
                                {docEvidenciaNombre}
                              </span>
                              <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono block truncate">
                                Respaldo • Adjunto por cliente
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewEvidencia({
                                  proformaId: proforma.id,
                                  cliente: proforma.cliente,
                                  version: versionUpper,
                                  motivo:
                                    ver.motivo ||
                                    proforma.motivoRechazoPrincipal ||
                                    'Diferencia en medidas / medidas de SKUs volumétricos',
                                  nombreArchivo: docEvidenciaNombre,
                                })
                              }
                              className="px-2.5 py-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-95"
                              title="Previsualizar documento de respaldo adjunto"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver evidencia</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadEvidencia(docEvidenciaNombre)}
                              className="p-1.5 bg-purple-100 hover:bg-purple-700 text-purple-700 hover:text-white dark:bg-purple-950/60 dark:hover:bg-purple-600 dark:text-purple-300 dark:hover:text-white border border-purple-200 hover:border-purple-700 dark:border-purple-800/60 dark:hover:border-purple-600 rounded-lg transition-all cursor-pointer shadow-2xs active:scale-95"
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
              </div>
            </div>
          );
        })}
      </div>

      {/* 5. Fila del final con 3 bloques comunes: Tipo de Acuerdo, Cuenta Corriente y Estado de Supervisión */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        <div className="p-3 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-white/5 shadow-2xs">
          <span className="text-[10px] text-gray-500 dark:text-gray-400 block uppercase font-bold tracking-wider">
            TIPO DE ACUERDO:
          </span>
          <strong className="text-gray-900 dark:text-white text-xs mt-0.5 block">
            {proforma.tipoAcuerdo || 'Tarifa diferenciada por SKU'}
          </strong>
        </div>

        <div className="p-3 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-white/5 shadow-2xs">
          <span className="text-[10px] text-gray-500 dark:text-gray-400 block uppercase font-bold tracking-wider">
            CUENTA CORRIENTE:
          </span>
          <span className="text-gray-900 dark:text-white font-mono font-bold text-xs mt-0.5 block">
            {proforma.cuentaCorrienteNombre || proforma.cuentaCorrienteId || '00-128-49921 (Banco de Chile)'}
          </span>
        </div>

        <div className="p-3 bg-white/80 dark:bg-slate-900/60 rounded-xl border border-gray-100 dark:border-white/5 shadow-2xs">
          <span className="text-[10px] text-gray-500 dark:text-gray-400 block uppercase font-bold tracking-wider">
            ESTADO DE SUPERVISIÓN:
          </span>
          <span className="font-extrabold text-xs mt-0.5 block text-purple-700 dark:text-purple-300">
            {proforma.estadoSupervision === 'Autorizada'
              ? `Autorizada / V°B° Otorgado${lastVersion?.aprobadoPorSupervisor ? ` (${lastVersion.aprobadoPorSupervisor})` : ''}`
              : proforma.estadoSupervision === 'Devuelta_Analista'
                ? 'Devuelta a Analista'
                : 'Pendiente de Autorización / V°B°'}
          </span>
        </div>
      </div>
    </div>
  );
}
