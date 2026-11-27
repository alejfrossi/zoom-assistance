<p align="center">
  <img src="assets/banner.jpg" alt="AssistCheck Banner" width="100%" />
</p>

# AssistCheck

**AssistCheck** es una extensión  que automatiza la toma de asistencia para cualquier plataforma de videollamadas en el navegador web.

Cruza automáticamente la lista de participantes activos en la llamada con tu archivo de **Excel** (`.xlsx`, `.xls`) o CSV, marca la asistencia en la columna adyacente y estampa la **fecha actual** de la clase en la planilla, permitiéndote exportar el mismo archivo de Excel actualizado con un solo clic.

> 🔒 **100% privado y local**: Todo se procesa directamente en tu navegador web. No requiere servidores externos, ni bases de datos, ni envía información a terceros.

---

## Características Principales

- 🌐 **Soporte multiplataforma universal**: Funciona sobre cualquier pestaña de videollamada web (Google Meet, Zoom Web, Discord, Microsoft Teams, Jitsi Meet, etc.).
- 📊 **Integración nativa con Excel**: Cargá tu planilla original de Excel (`.xlsx` o `.xls`), procesá la llamada y descargá ese mismo archivo con las marcas de asistencia y la fecha del día estampada.
- 📷 **Detección de estado de cámara**: Informa si los participantes tienen la cámara web encendida o apagada al momento del escaneo.
- ⚡ **Rápido y liviano**: Procesamiento instantáneo en el navegador con interfaz oscura, clara y moderna.

---

## Requisitos

- Cualquier navegador web (Google Chrome, Brave, Microsoft Edge, Opera).
- Acceder a la llamada desde el **navegador web** (no desde la aplicación de escritorio).
- Tu lista de alumnos en formato **Excel (`.xlsx`, `.xls`)** o **CSV**.

---

## Formato del archivo Excel

La extensión está diseñada para adaptarse a tu formato de trabajo:

1. **Columna de Alumnos**: Una columna que contenga los nombres de los estudiantes (con o sin encabezado como `Alumno`, `Nombre`, `Estudiante`).
2. **Columna de Asistencia**: La columna que se encuentra **inmediatamente al lado** (adyacente a la derecha). En esta columna:
   - En la **casilla de encabezado**, AssistCheck escribe la **fecha actual** (ejemplo: `Asistencia (27/11/2026)`).
   - En cada fila correspondiente al alumno, escribe `Presente` o `Ausente`.

### Ejemplo de planilla Excel:

| A (Alumnos) | B (Asistencia) | C (Observaciones) |
|---|---|---|
| **Alumno** | *(aquí se estampa la fecha)* | *(se conservan tus datos)* |
| Juan Gimenez Rodriguez | | |
| Ana Perez | | |
| Carlos Gomez | | |

Al exportar, el archivo resultante contendrá:

| A (Alumnos) | B (Asistencia) | C (Observaciones) |
|---|---|---|
| **Alumno** | **Asistencia (27/11/2026)** | *(se conservan tus datos)* |
| Juan Gimenez Rodriguez | Presente | |
| Ana Perez | Ausente | |
| Carlos Gomez | Presente | |

---

## Instalación (Modo Desarrollador)

1. Descargá o cloná este repositorio en tu computadora.
2. Abrí Chrome y escribí en la barra de direcciones:
   ```
   chrome://extensions/
   ```
3. Activá el interruptor **Modo de desarrollador** (esquina superior derecha).
4. Hacé clic en el botón **Cargar extensión sin comprimir** (arriba a la izquierda).
5. Seleccioná la carpeta **`extension/`** del proyecto.
6. Hacé clic en el ícono de extensiones (🧩) en la barra de herramientas de Chrome y fijá (**📌**) **AssistCheck** para tenerla siempre accesible.

---

## Modo de uso paso a paso

1. **Unite a la videollamada** en Chrome (Google Meet, Zoom web, Discord, etc.).
2. **Abrí el panel de participantes**:
   - En **Google Meet**: Hacé clic en el ícono de **Personas** (abajo a la derecha).
   - En **Zoom**: Hacé clic en el botón **Participantes** de la barra inferior.
   - En **Discord**: Asegurate de estar conectado al canal de voz o llamada.
   - En **Microsoft Teams**: Abrí el panel de **Gente / Participantes**.
3. **Abrí AssistCheck**: Hacé clic en el ícono de la extensión en la barra de Chrome.
4. **Cargá tu Excel**: Hacé clic en **Elegir archivo** y seleccioná tu planilla `.xlsx` (o `.csv`). Verás los detalles detectados (columna de alumnos, columna adyacente y fecha).
5. **Escanear**: Hacé clic en **⚡ Escanear y procesar asistencia**.
6. **Revisá los resultados**: En pantalla verás la plataforma detectada, el resumen de presentes/ausentes y la tabla de alumnos.
7. **Descargar**: Hacé clic en **⬇ Descargar Excel actualizado (.xlsx)** para guardar el archivo con la asistencia del día.

---

## Preguntas Frecuentes & Solución de Problemas

- **¿No se detectan participantes?**  
  Asegurate de que el panel de **Participantes** o **Personas** esté abierto en la pantalla de la llamada antes de hacer clic en escanear.
- **¿Funciona si uso la app instalada de Zoom o Teams?**  
  No, las extensiones de Chrome solo pueden interactuar con páginas abiertas dentro del propio navegador. Abrí la reunión en el navegador para usarla.
- **¿Qué pasa con el resto de los datos de mi Excel?**  
  Se mantienen intactos. AssistCheck solo escribe en la columna de asistencia adyacente y en la celda de fecha, preservando todas las demás columnas, filas y hojas.

---

## Licencia y Propiedad Intelectual

Copyright © 2026 Alejo Rossi. Todos los derechos reservados.  
Este software y su código fuente son propiedad exclusiva del autor. Prohibida su copia, distribución o modificación no autorizada.

