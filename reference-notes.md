# Sistema de Flujo de Ingresos y Egresos - Referencia

## Estructura del sistema original:

### 1. Dashboard (Panel Principal)
- Filtro por mes (input type month)
- Tarjetas de resumen: Ingresos del mes, Egresos del mes, Flujo neto del mes, Saldo Acumulado
- Tabla "Saldos al momento por banco/cuenta": columnas Banco/Cuenta, Ingresos mes, Egresos mes, Saldo Acumulado
- Tabla "Últimos movimientos": columnas Fecha, Tipo, Banco, Categoría, Concepto, Monto

### 2. Ingresos
- Formulario "Registrar Ingreso": Fecha, Banco*, Categoría*, Tipo de Cobro*, Monto*, Concepto*
- Tabla "Ingresos Registrados": Fecha, Banco, Categoría, Tipo Cobro, Concepto, Monto, Acción

### 3. Egresos
- Formulario "Registrar Egreso": Fecha, Banco*, Categoría*, Monto*, Concepto*
- Tabla "Egresos Registrados": Fecha, Banco, Categoría, Concepto, Monto, Acción

### 4. Catálogos
- Bancos/Cuentas: agregar/eliminar (por defecto: Banco Principal, Efectivo)
- Categorías de Ingreso: agregar/eliminar
- Categorías de Egreso: agregar/eliminar
- Tipos de Cobro: agregar/eliminar

### 5. Reportes
- Sección vacía (por implementar)

## Notas de diseño:
- Navegación horizontal con tabs (Dashboard, Ingresos, Egresos, Catálogos, Reportes)
- Diseño limpio con tarjetas
- Colores: ingresos en verde, egresos en rojo, flujo neto en azul
- Saldo acumulado en negro
