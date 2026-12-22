"use client";

import { Fragment, useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getGroupedRowModel,
  getExpandedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type GroupingState,
} from "@tanstack/react-table";
import { DndContext, useDroppable, type CollisionDetection, type DragEndEvent, closestCenter } from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as XLSX from "xlsx";

const ID_ZONA = "zona-agrupamiento";

// Widget único y transversal (PLT-011 regla 2): server-side ya filtró el
// dataset (rango de fechas, correo, etc. -- eso lo arma cada pagina en su
// propio formulario, este componente no lo sabe). Lo que sigue es 100%
// client-side sobre lo ya traido: busqueda global, orden, reordenar
// columnas (drag), agrupar (drag a la zona de arriba o boton + del
// encabezado), exportar.
//
// `valor()` es lo que se busca/ordena/exporta (texto/numero plano);
// `render()` es opcional para una presentacion mas rica (chip, icono) --
// si falta, se muestra `valor()` tal cual. No importa `next/*`: portable a
// Capacitor si algun dia una app nativa lo necesita (ver §8 de
// gobernanza/estandares/01-convenciones-codificacion.md).
export interface ColumnaDataGrid<T> {
  id: string;
  encabezado: string;
  valor: (fila: T) => string | number;
  render?: (fila: T) => React.ReactNode;
  ordenable?: boolean;
}

const LETRAS_INDICE = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "#",
] as const;

function normalizarTextoBusqueda(txt: string): string {
  return String(txt || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function coincideTelefonoDigitos(query: string, valor: string): boolean {
  const digitosQ = query.replace(/\D/g, "");
  if (digitosQ.length < 4) return false;
  const digitosVal = valor.replace(/\D/g, "");
  if (digitosVal.length < 4) return false;
  const sinPrefijoQ =
    digitosQ.startsWith("593") && digitosQ.length > 5
      ? digitosQ.slice(3).replace(/^0+/, "")
      : digitosQ.startsWith("0") && digitosQ.length >= 9
        ? digitosQ.replace(/^0+/, "")
        : query.trim().startsWith("+") && digitosQ.length >= 10
          ? digitosQ.slice(-9)
          : digitosQ;
  if (sinPrefijoQ.length >= 4 && digitosVal.includes(sinPrefijoQ)) return true;
  return digitosVal.includes(digitosQ);
}

function obtenerInicialAlfabetica(texto: string): string {
  const limpio = normalizarTextoBusqueda(texto).trim();
  if (!limpio) return "#";
  const c = limpio.charAt(0).toUpperCase();
  if (c >= "A" && c <= "Z") return c;
  return "#";
}

export interface DataGridProps<T> {
  columnas: ColumnaDataGrid<T>[];
  filas: T[];
  idFila: (fila: T) => string;
  nombreExportacion: string;
  contenidoExpandible?: (fila: T) => React.ReactNode;
  busquedaInicial?: string;
  filasExpandidasIniciales?: string[];
  alHacerDobleClickFila?: (fila: T) => void;
  placeholderBusqueda?: string;
  tamanoPaginaInicial?: number;
  campoIndiceAlfabetico?: (fila: T) => string;
  textoBusquedaExtra?: (fila: T) => string;
  ocultarBuscador?: boolean;
  estiloFila?: (fila: T) => React.CSSProperties | undefined;
}

function esClickEnControlInteractivo(target: EventTarget | null): boolean {
  if (typeof Element === "undefined" || !(target instanceof Element)) return false;
  return Boolean(target.closest("button, a, input, select, textarea, label"));
}

export function DataGrid<T>({
  columnas,
  filas,
  idFila,
  nombreExportacion,
  contenidoExpandible,
  busquedaInicial = "",
  filasExpandidasIniciales,
  alHacerDobleClickFila,
  placeholderBusqueda = "Buscar en todo lo que ves…",
  tamanoPaginaInicial = 50,
  campoIndiceAlfabetico,
  textoBusquedaExtra,
  ocultarBuscador = false,
  estiloFila,
}: DataGridProps<T>) {
  const [busqueda, setBusqueda] = useState(busquedaInicial);
  const busquedaDiferida = useDeferredValue(busqueda);
  const [letraActiva, setLetraActiva] = useState<string>("TODAS");
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [tamanoPagina, setTamanoPagina] = useState<number>(tamanoPaginaInicial);
  const [orden, setOrden] = useState<SortingState>([]);
  const [agrupamiento, setAgrupamiento] = useState<GroupingState>([]);
  const [ordenColumnas, setOrdenColumnas] = useState<string[]>(columnas.map((c) => c.id));
  const [expandidas, setExpandidas] = useState<Set<string>>(
    () => new Set(filasExpandidasIniciales ?? [])
  );
  const ultimoToqueFilaRef = useRef<{ id: string; ts: number } | null>(null);

  useEffect(() => {
    setBusqueda(busquedaInicial);
  }, [busquedaInicial]);

  useEffect(() => {
    setPaginaActual(1);
  }, [busquedaDiferida, letraActiva, filas, orden, agrupamiento, tamanoPagina]);

  const conteoPorLetra = useMemo(() => {
    const mapa: Record<string, number> = {};
    if (!campoIndiceAlfabetico) return mapa;
    for (const f of filas) {
      const letra = obtenerInicialAlfabetica(campoIndiceAlfabetico(f));
      mapa[letra] = (mapa[letra] || 0) + 1;
    }
    return mapa;
  }, [filas, campoIndiceAlfabetico]);

  const filasParaTabla = useMemo(() => {
    if (busquedaDiferida.trim().length > 0) return filas;
    if (!campoIndiceAlfabetico || letraActiva === "TODAS") return filas;
    return filas.filter((f) => obtenerInicialAlfabetica(campoIndiceAlfabetico(f)) === letraActiva);
  }, [filas, busquedaDiferida, campoIndiceAlfabetico, letraActiva]);

  useEffect(() => {
    if (filasExpandidasIniciales && filasExpandidasIniciales.length > 0) {
      setExpandidas((prev) => {
        const next = new Set(prev);
        for (const id of filasExpandidasIniciales) {
          if (id) next.add(id);
        }
        return next;
      });
    }
  }, [filasExpandidasIniciales]);
  // Sin un id propio, dnd-kit numera sus `aria-describedby` con un contador
  // global que no coincide entre servidor y cliente y React tira un error de
  // hidratacion en cada carga. `useId` si es estable entre ambos.
  const idDnd = useId();

  const definicionColumnas = useMemo<ColumnDef<T>[]>(
    () =>
      columnas.map((c) => ({
        id: c.id,
        header: c.encabezado,
        accessorFn: c.valor,
        cell: (info) => (c.render ? c.render(info.row.original) : String(info.getValue())),
        enableSorting: c.ordenable ?? true,
        enableGrouping: true,
      })),
    [columnas],
  );

  const tabla = useReactTable({
    data: filasParaTabla,
    columns: definicionColumnas,
    state: { sorting: orden, grouping: agrupamiento, globalFilter: busquedaDiferida, columnOrder: ordenColumnas },
    globalFilterFn: (row, columnId, filterValue) => {
      const qRaw = String(filterValue ?? "").trim();
      if (!qRaw) return true;
      const qNorm = normalizarTextoBusqueda(qRaw);
      const valStr = String(row.getValue(columnId) ?? "");
      if (normalizarTextoBusqueda(valStr).includes(qNorm)) return true;
      if (coincideTelefonoDigitos(qRaw, valStr)) return true;

      if (textoBusquedaExtra && columnId === columnas[0]?.id) {
        const extra = textoBusquedaExtra(row.original);
        if (extra) {
          if (normalizarTextoBusqueda(extra).includes(qNorm)) return true;
          if (coincideTelefonoDigitos(qRaw, extra)) return true;
        }
      }
      return false;
    },
    onSortingChange: setOrden,
    onGroupingChange: setAgrupamiento,
    onGlobalFilterChange: setBusqueda,
    onColumnOrderChange: setOrdenColumnas,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getRowId: (fila) => idFila(fila),
    autoResetExpanded: false,
  });

  // La zona de agrupamiento es una caja ancha (100% del grid) y las columnas
  // son angostas: con `closestCenter` a secas el centro de la zona queda mas
  // lejos del centro de la columna arrastrada que el de la columna vecina, asi
  // que la zona NUNCA gana la colision y soltar encima de ella no agrupaba.
  // Por eso primero preguntamos si el puntero esta literalmente dentro de la
  // zona; solo si no lo esta caemos a `closestCenter`, que es lo correcto para
  // reordenar entre columnas de tamaño parecido.
  const deteccionColision = useCallback<CollisionDetection>((argumentos) => {
    const zonaRect = argumentos.droppableRects.get(ID_ZONA);
    if (zonaRect) {
      const punto = argumentos.pointerCoordinates;
      const bajoElPuntero =
        punto != null &&
        punto.x >= zonaRect.left &&
        punto.x <= zonaRect.left + zonaRect.width &&
        punto.y >= zonaRect.top &&
        punto.y <= zonaRect.top + zonaRect.height;
      // La zona vive justo encima de la fila de encabezados: si el centro de la
      // columna arrastrada subio hasta la banda, la intencion es agrupar.
      // Reordenar es un gesto horizontal, asi que no se pisan.
      const centroVertical = argumentos.collisionRect.top + argumentos.collisionRect.height / 2;
      const subioALaBanda = centroVertical < zonaRect.top + zonaRect.height;
      if (bajoElPuntero || subioALaBanda) {
        const contenedorZona = argumentos.droppableContainers.find((contenedor) => contenedor.id === ID_ZONA);
        if (contenedorZona) return [{ id: ID_ZONA, data: { droppableContainer: contenedorZona, value: 0 } }];
      }
    }
    return closestCenter(argumentos);
  }, []);

  // Un solo DndContext maneja ambos gestos sobre el mismo handle de columna:
  // soltar sobre "zona-agrupamiento" agrupa, soltar sobre otra columna
  // reordena. Dos DndContext anidados (uno para cada gesto) no funciona --
  // useSortable solo se conecta al DndContext mas cercano, asi que el gesto
  // nunca llega al contexto externo.
  function alTerminarArrastre(evento: DragEndEvent) {
    const { active, over } = evento;
    if (!over) return;
    const columnaId = String(active.id);
    if (over.id === ID_ZONA) {
      if (!agrupamiento.includes(columnaId)) setAgrupamiento((actual) => [...actual, columnaId]);
      return;
    }
    if (active.id === over.id) return;
    setOrdenColumnas((actual) => {
      const desde = actual.indexOf(columnaId);
      const hasta = actual.indexOf(String(over.id));
      return arrayMove(actual, desde, hasta);
    });
  }

  function quitarAgrupamiento(columnaId: string) {
    setAgrupamiento((actual) => actual.filter((id) => id !== columnaId));
  }

  // El arrastre no es alcanzable con teclado ni comodo en tactil, asi que cada
  // encabezado ofrece ademas un boton que agrega/quita esa columna del
  // agrupamiento. Misma accion, dos caminos.
  function alternarAgrupamiento(columnaId: string) {
    setAgrupamiento((actual) =>
      actual.includes(columnaId) ? actual.filter((id) => id !== columnaId) : [...actual, columnaId],
    );
  }

  function alternarExpandida(id: string) {
    setExpandidas((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(id)) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  }

  function filasParaExportar(): string[][] {
    const encabezados = columnas.map((c) => c.encabezado);
    // Con agrupamiento activo, `getRowModel()` solo lista las subfilas de los
    // grupos expandidos: exportar tal cual perderia todo lo colapsado. Bajamos
    // a las hojas para que el archivo siempre lleve el dataset filtrado
    // completo, sin importar que grupos esten abiertos.
    const hojas: T[] = [];
    const recorrer = (filas: { getIsGrouped: () => boolean; subRows: unknown[]; original: T }[]) => {
      for (const fila of filas) {
        if (fila.getIsGrouped()) recorrer(fila.subRows as typeof filas);
        else hojas.push(fila.original);
      }
    };
    recorrer(tabla.getRowModel().rows);
    const cuerpo = hojas.map((fila) => columnas.map((c) => String(c.valor(fila))));
    return [encabezados, ...cuerpo];
  }

  function exportarExcel() {
    const hoja = XLSX.utils.aoa_to_sheet(filasParaExportar());
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Datos");
    XLSX.writeFile(libro, `${nombreExportacion}.xlsx`);
  }

  function exportarCsv() {
    const filasTexto = filasParaExportar();
    const csv = filasTexto.map((fila) => fila.map((celda) => `"${celda.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `${nombreExportacion}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  const todasLasFilasVisibles = tabla.getRowModel().rows;
  const totalPaginas =
    tamanoPagina > 0 ? Math.max(1, Math.ceil(todasLasFilasVisibles.length / tamanoPagina)) : 1;
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicioPagina = tamanoPagina > 0 ? (paginaSegura - 1) * tamanoPagina : 0;
  const filasPagina =
    tamanoPagina > 0
      ? todasLasFilasVisibles.slice(inicioPagina, inicioPagina + tamanoPagina)
      : todasLasFilasVisibles;

  return (
    <div className="datagrid">
      <div className="datagrid-toolbar">
        {!ocultarBuscador && (
          <input
            type="search"
            className="datagrid-busqueda"
            placeholder={placeholderBusqueda}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        )}
        <div className="datagrid-exportar">
          <button type="button" className="btn-mini" onClick={exportarExcel}>
            Exportar a Excel
          </button>
          <button type="button" className="btn-mini" onClick={exportarCsv}>
            Exportar a CSV
          </button>
        </div>
      </div>

      {campoIndiceAlfabetico && filas.length > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            flexWrap: "wrap",
            marginBottom: "10px",
            padding: "6px 8px",
            borderRadius: "10px",
            background: "var(--cf-fcfbf9, #FCFBF9)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          }}
        >
          <button
            type="button"
            onClick={() => setLetraActiva("TODAS")}
            title={`Mostrar todas las iniciales (${filas.length})`}
            aria-label={`Mostrar todos (${filas.length})`}
            style={{
              padding: "3px 8px",
              borderRadius: "6px",
              border:
                letraActiva === "TODAS" && busqueda.trim().length === 0
                  ? "1px solid var(--cb-1f1c19, #1F1C19)"
                  : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background:
                letraActiva === "TODAS" && busqueda.trim().length === 0
                  ? "#1F1C19"
                  : "var(--cf-ffffff, #FFFFFF)",
              color:
                letraActiva === "TODAS" && busqueda.trim().length === 0
                  ? "#FFFFFF"
                  : "var(--ct-3a3530, #3A3530)",
              fontSize: "0.72rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Todos ({filas.length})
          </button>

          {LETRAS_INDICE.map((letra) => {
            const conteo = conteoPorLetra[letra] || 0;
            const activa = letraActiva === letra && busqueda.trim().length === 0;
            return (
              <button
                key={letra}
                type="button"
                disabled={conteo === 0}
                onClick={() => {
                  setLetraActiva((prev) => (prev === letra ? "TODAS" : letra));
                }}
                title={`Letra ${letra} (${conteo} registros)`}
                aria-label={`Filtrar por letra ${letra}`}
                style={{
                  minWidth: "24px",
                  padding: "3px 5px",
                  borderRadius: "6px",
                  border: activa
                    ? "1px solid var(--cb-1f1c19, #1F1C19)"
                    : "1px solid var(--cb-e6e2da, #E6E2DA)",
                  background: activa
                    ? "#1F1C19"
                    : conteo === 0
                      ? "transparent"
                      : "var(--cf-ffffff, #FFFFFF)",
                  color: activa
                    ? "#FFFFFF"
                    : conteo === 0
                      ? "var(--ct-c2bbb0, #C2BBB0)"
                      : "var(--ct-3a3530, #3A3530)",
                  fontSize: "0.71rem",
                  fontWeight: activa ? 700 : 600,
                  cursor: conteo === 0 ? "default" : "pointer",
                  opacity: conteo === 0 ? 0.55 : 1,
                }}
              >
                {letra}
              </button>
            );
          })}

          {busqueda.trim().length > 0 && letraActiva !== "TODAS" && (
            <span
              style={{
                marginLeft: "auto",
                fontSize: "0.71rem",
                fontWeight: 600,
                color: "var(--ct-57524c, #57524C)",
              }}
            >
              Buscando en todo el directorio
            </span>
          )}
        </div>
      )}

      <DndContext id={idDnd} collisionDetection={deteccionColision} onDragEnd={alTerminarArrastre}>
        <ZonaAgrupamiento columnas={columnas} agrupamiento={agrupamiento} onQuitar={quitarAgrupamiento} />

        <div className="datagrid-envoltura">
          <table className="datagrid-tabla">
            <thead>
              <SortableContext items={ordenColumnas} strategy={horizontalListSortingStrategy}>
                <tr>
                  {contenidoExpandible && <th className="datagrid-th-expandir" />}
                  {tabla.getHeaderGroups()[0]?.headers.map((encabezado) => (
                    <EncabezadoArrastrable
                      key={encabezado.id}
                      id={encabezado.id}
                      titulo={String(encabezado.column.columnDef.header)}
                      ordenActual={encabezado.column.getIsSorted()}
                      alOrdenar={encabezado.column.getCanSort() ? encabezado.column.getToggleSortingHandler() : undefined}
                      agrupada={agrupamiento.includes(encabezado.column.id)}
                      alAgrupar={() => alternarAgrupamiento(encabezado.column.id)}
                    />
                  ))}
                </tr>
              </SortableContext>
            </thead>
            <tbody>
              {filasPagina.map((fila) => {
                if (fila.getIsGrouped()) {
                  return (
                    <tr key={fila.id} className="datagrid-fila-grupo">
                      <td colSpan={columnas.length + (contenidoExpandible ? 1 : 0)}>
                        <button type="button" className="datagrid-toggle-grupo" onClick={fila.getToggleExpandedHandler()}>
                          {/* Con agrupamiento anidado `subRows` son los subgrupos y `getLeafRows()`
                              mezcla subgrupos con filas: ambos mienten. Contamos solo hojas reales. */}
                          {fila.getIsExpanded() ? "▾" : "▸"} {String(fila.getValue(fila.groupingColumnId ?? ""))} (
                          {fila.getLeafRows().filter((hoja) => !hoja.getIsGrouped()).length})
                        </button>
                      </td>
                    </tr>
                  );
                }
                const expandidaAhora = expandidas.has(fila.id);
                return (
                  <Fragment key={fila.id}>
                    <tr
                      style={{
                        ...(estiloFila ? estiloFila(fila.original) : undefined),
                        ...(alHacerDobleClickFila ? { cursor: "pointer" } : undefined),
                      }}
                      title={alHacerDobleClickFila ? "Doble clic o doble toque para editar" : undefined}
                      onDoubleClick={
                        alHacerDobleClickFila
                          ? (e) => {
                              if (esClickEnControlInteractivo(e.target)) return;
                              alHacerDobleClickFila(fila.original);
                            }
                          : undefined
                      }
                      onTouchMove={
                        alHacerDobleClickFila
                          ? () => {
                              ultimoToqueFilaRef.current = null;
                            }
                          : undefined
                      }
                      onTouchEnd={
                        alHacerDobleClickFila
                          ? (e) => {
                              if (esClickEnControlInteractivo(e.target)) return;
                              const ahora = Date.now();
                              const prev = ultimoToqueFilaRef.current;
                              if (prev && prev.id === fila.id && ahora - prev.ts <= 360) {
                                ultimoToqueFilaRef.current = null;
                                e.preventDefault();
                                alHacerDobleClickFila(fila.original);
                              } else {
                                ultimoToqueFilaRef.current = { id: fila.id, ts: ahora };
                              }
                            }
                          : undefined
                      }
                    >
                      {contenidoExpandible && (
                        <td className="datagrid-td-expandir">
                          <button type="button" className="datagrid-boton-expandir" onClick={() => alternarExpandida(fila.id)}>
                            {expandidaAhora ? "▾" : "▸"}
                          </button>
                        </td>
                      )}
                      {fila.getVisibleCells().map((celda) => (
                        <td key={celda.id}>{flexRender(celda.column.columnDef.cell, celda.getContext())}</td>
                      ))}
                    </tr>
                    {contenidoExpandible && expandidaAhora && (
                      <tr className="datagrid-fila-detalle">
                        <td colSpan={columnas.length + 1}>{contenidoExpandible(fila.original)}</td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </DndContext>

      {todasLasFilasVisibles.length === 0 && <p className="historial-fecha">Sin resultados.</p>}

      {(todasLasFilasVisibles.length > 25 || (tamanoPagina > 0 && todasLasFilasVisibles.length > tamanoPagina)) && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            marginTop: "10px",
            paddingTop: "10px",
            borderTop: "1px solid var(--cb-e6e2da, #E6E2DA)",
            fontSize: "0.76rem",
            color: "var(--ct-57524c, #57524C)",
          }}
        >
          <span>
            Mostrando{" "}
            <strong>
              {todasLasFilasVisibles.length === 0 ? 0 : inicioPagina + 1}–
              {tamanoPagina > 0
                ? Math.min(inicioPagina + tamanoPagina, todasLasFilasVisibles.length)
                : todasLasFilasVisibles.length}
            </strong>{" "}
            de <strong>{todasLasFilasVisibles.length}</strong>
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span>Por página:</span>
              <select
                value={tamanoPagina}
                onChange={(e) => setTamanoPagina(Number(e.target.value))}
                aria-label="Filas por página"
                style={{
                  padding: "4px 8px",
                  borderRadius: "6px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
                <option value={0}>Todos</option>
              </select>
            </label>

            {tamanoPagina > 0 && totalPaginas > 1 && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <button
                  type="button"
                  className="btn-mini"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual(1)}
                  title="Primera página"
                  aria-label="Primera página"
                >
                  «
                </button>
                <button
                  type="button"
                  className="btn-mini"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                  title="Página anterior"
                  aria-label="Página anterior"
                >
                  ‹ Anterior
                </button>
                <span style={{ padding: "0 6px", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                  Página {paginaSegura} / {totalPaginas}
                </span>
                <button
                  type="button"
                  className="btn-mini"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                  title="Página siguiente"
                  aria-label="Página siguiente"
                >
                  Siguiente ›
                </button>
                <button
                  type="button"
                  className="btn-mini"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() => setPaginaActual(totalPaginas)}
                  title="Última página"
                  aria-label="Última página"
                >
                  »
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ZonaAgrupamiento<T>({
  columnas,
  agrupamiento,
  onQuitar,
}: {
  columnas: ColumnaDataGrid<T>[];
  agrupamiento: string[];
  onQuitar: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: ID_ZONA });
  return (
    <div ref={setNodeRef} className={`datagrid-zona-agrupamiento${isOver ? " datagrid-zona-agrupamiento-activa" : ""}`}>
      {agrupamiento.length === 0 ? (
        <span className="datagrid-zona-vacia">Arrastra una columna aquí, o usa el + del encabezado, para agrupar</span>
      ) : (
        agrupamiento.map((id) => {
          const columna = columnas.find((c) => c.id === id);
          return (
            <span key={id} className="datagrid-chip-agrupado">
              {columna?.encabezado ?? id}
              <button type="button" onClick={() => onQuitar(id)} aria-label={`Quitar agrupamiento por ${columna?.encabezado}`}>
                ×
              </button>
            </span>
          );
        })
      )}
    </div>
  );
}

function EncabezadoArrastrable({
  id,
  titulo,
  ordenActual,
  alOrdenar,
  agrupada,
  alAgrupar,
}: {
  id: string;
  titulo: string;
  ordenActual: false | "asc" | "desc";
  alOrdenar?: (evento: unknown) => void;
  agrupada: boolean;
  alAgrupar: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const estilo = { transform: CSS.Transform.toString(transform), transition };
  return (
    <th ref={setNodeRef} style={estilo} className="datagrid-th">
      <span className="datagrid-th-arrastrar" {...attributes} {...listeners} title="Arrastra para reordenar o agrupar">
        ⠿
      </span>
      <button type="button" className="datagrid-th-boton" onClick={alOrdenar} disabled={!alOrdenar}>
        {titulo}
        {ordenActual === "asc" && " ▲"}
        {ordenActual === "desc" && " ▼"}
      </button>
      <button
        type="button"
        className={`datagrid-th-agrupar${agrupada ? " datagrid-th-agrupar-activa" : ""}`}
        onClick={alAgrupar}
        aria-pressed={agrupada}
        title={agrupada ? `Quitar agrupamiento por ${titulo}` : `Agrupar por ${titulo}`}
      >
        {agrupada ? "−" : "+"}
      </button>
    </th>
  );
}
