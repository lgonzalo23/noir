# Manual de usuario de GitHub — Proyecto Noir

[Volver al README](../README.md) · [Documentación técnica](DOCUMENTACION_TECNICA.md)

Este manual está dirigido al equipo del curso **Herramientas de Desarrollo**.
Explica cómo gestionar Noir con Git y GitHub; no es un manual de las pantallas
de reservas. Los procedimientos de escritura, publicación e integración son
instrucciones para el usuario: no se ejecutaron al elaborar este documento.

## 1. Introducción y acceso al repositorio

**Finalidad:** identificar el espacio de colaboración y los permisos necesarios.

1. Abrir [lgonzalo23/noir](https://github.com/lgonzalo23/noir).
2. Consultar el README para conocer el objetivo académico y el alcance implementado.
3. Iniciar sesión en GitHub para participar. La consulta y clonación del repositorio
   público no requieren permisos de escritura.
4. Para publicar ramas, revisar PR o gestionar tareas, utilizar una cuenta con los
   permisos correspondientes. La administración de Settings requiere permisos adicionales.
5. Autenticarse con las opciones admitidas por GitHub y el gestor de credenciales
   del equipo; no guardar contraseñas, tokens ni claves privadas en archivos versionados.

**Ejemplo Noir:** la versión estable es
[`v1.0.0`](https://github.com/lgonzalo23/noir/releases/tag/v1.0.0), asociada al
commit [`49a96da`](https://github.com/lgonzalo23/noir/commit/49a96da).
Su código y notas permiten identificar qué se entregó, independientemente de
los cambios que se incorporen después.

## 2. Navegación y estructura del repositorio

**Finalidad:** localizar código, historial, tareas y resultados sin modificar archivos.

1. En [Code](https://github.com/lgonzalo23/noir), seleccionar una rama o tag con el
   selector de versión antes de consultar archivos.
2. Abrir los directorios del árbol y utilizar el historial del archivo para revisar cambios.
3. Consultar las secciones siguientes según la actividad:

| Sección | Uso en Noir |
|---|---|
| [Branches](https://github.com/lgonzalo23/noir/branches) | Consultar `main`, `develop` y ramas `feature/*`. |
| [Commits de main](https://github.com/lgonzalo23/noir/commits/main/) | Revisar quién cambió archivos, mensajes y diferencias. |
| [Pull Requests](https://github.com/lgonzalo23/noir/pulls) | Proponer y revisar integraciones. |
| [Issues](https://github.com/lgonzalo23/noir/issues) | Consultar tareas, incidencias, responsables y discusión. |
| [Projects](https://github.com/lgonzalo23/noir/projects) | Abrir la planificación Kanban y temporal vinculada al repositorio. |
| [Actions](https://github.com/lgonzalo23/noir/actions) | Consultar comprobaciones y publicaciones automatizadas. |
| [Releases](https://github.com/lgonzalo23/noir/releases) | Consultar versiones y notas de entrega. |
| [Packages](https://github.com/lgonzalo23/noir/packages) | Acceder a los paquetes vinculados y sus etiquetas. |

4. En el árbol, ubicar `backend/` y `public/` para la aplicación, `src/` y `test/`
   para el módulo Java original, `.github/workflows/` para automatización y
   `docs/` para documentación.
5. Revisar [DOCUMENTACION_TECNICA.md](DOCUMENTACION_TECNICA.md) para endpoints,
   variables, pruebas e instalación; no confundir documentación con archivos de secretos.

**Ejemplo Noir:** comparar el contenido de `compose.ghcr.yaml` en `main` con su
[historial](https://github.com/lgonzalo23/noir/commits/main/compose.ghcr.yaml)
permite seguir la incorporación de la distribución sin reconstrucción.

## 3. Clonación del repositorio y gestión de commits

**Finalidad:** obtener una copia local y registrar cambios pequeños y trazables.

1. Instalar Git y abrir una terminal en la carpeta de trabajo elegida.
2. Copiar la URL HTTPS desde Code y clonar:

```sh
git clone https://github.com/lgonzalo23/noir.git
cd noir
git remote -v
git status
```

3. Si es necesario, configurar la identidad propia para este repositorio:

```sh
git config user.name "TU NOMBRE"
git config user.email "TU CORREO VERIFICADO O NOREPLY"
```

4. Antes de editar, crear o seleccionar una rama de trabajo como indica el apartado 4.
5. Revisar las diferencias y seleccionar explícitamente los archivos que corresponden
   al cambio. Ejemplo de un futuro commit documental:

```sh
git diff
git diff --check
git add docs/MANUAL_USUARIO_GITHUB.md README.md
git diff --cached
git commit -m "docs: incorporar manual de GitHub de Noir"
```

6. Comprobar el resultado con `git status` y `git log --oneline -5`.
   El commit es local; no equivale a publicarlo ni a integrar una PR.

**Ejemplo Noir:** el commit
[`4c12f16`](https://github.com/lgonzalo23/noir/commit/4c12f16) actualizó README y
documentación técnica. Puede examinarse sin cambiar archivos:

```sh
git show --stat 4c12f16
git log --oneline --graph --decorate --all
```

No añadir `.env`, `.env.ghcr`, dependencias ni reportes temporales. Comprobar
`.gitignore` y el contenido preparado antes de confirmar; evitar `git add .`
cuando incluya archivos ajenos a la tarea.

## 4. Creación y gestión de ramas

**Finalidad:** aislar cambios y conservar las ramas principales como referencias de integración.

| Rama | Función |
|---|---|
| `main` | Versión integrada; activa publicación y despliegue al recibir cambios. |
| `develop` | Integración habitual del desarrollo; recibe CI. |
| `feature/mejoras-sistema` | Rama real de las mejoras integrales del sistema. |
| `feature/distribucion-ghcr` | Rama real de distribución y documentación. |
| `feature/manual-github` | Rama documental creada desde `main` para este manual. |

1. Verificar que no haya cambios sin guardar y actualizar las referencias remotas:

```sh
git status --short
git fetch origin
git branch -vv
```

2. Elegir la base acordada. Habitualmente se crea una feature desde `develop`:

```sh
git switch develop
git pull --ff-only origin develop
git switch -c feature/nueva-mejora
```

`feature/nueva-mejora` es un nombre de ejemplo para trabajo futuro; sustituirlo por
uno disponible. Si `--ff-only` falla, revisar la divergencia con el equipo, sin
forzar la actualización ni descartar cambios.

3. Para esta entrega se comprobó `main == origin/main == 49a96da` con árbol limpio
   y se creó `feature/manual-github` desde `main`. Es una base elegida para este
   trabajo documental, no un cambio del flujo habitual `feature → develop → main`.
4. Para volver a una rama existente, utilizar `git switch NOMBRE_DE_RAMA`.
5. Cuando el trabajo tenga commits revisados y esté autorizado publicarlo:

```sh
git push -u origin feature/nueva-mejora
```

6. Tras la integración, comprobar que la rama ya no sea necesaria antes de retirarla.
   Conservar las referencias académicas e históricas que el equipo requiera.
   No usar `push --force` ni borrar ramas principales para resolver divergencias.

Enlace: [ramas del repositorio](https://github.com/lgonzalo23/noir/branches).
Los comandos de publicación anteriores no publican automáticamente el manual actual.

## 5. Creación y gestión de Pull Requests

**Finalidad:** revisar cambios y comprobar su calidad antes de integrarlos.

1. Publicar la rama de trabajo cuando corresponda y abrir
   [Pull Requests → New pull request](https://github.com/lgonzalo23/noir/compare).
2. Seleccionar **base** (destino) y **compare** (origen). Para una feature habitual,
   base `develop`; para preparar la versión integrada, base `main` y compare `develop`.
3. Revisar Files changed y Commits. Escribir título, propósito, alcance y
   validaciones realizadas; relacionar Issues con `#numero` cuando proceda.
4. Solicitar revisión si hay revisores disponibles. Usar Conversation para aclarar
   decisiones y resolver observaciones; no publicar secretos en comentarios.
5. Revisar Checks: CI para PR hacia `develop`, QA para PR hacia `main`.
   Un resultado pendiente o fallido no debe presentarse como aprobado.
6. Corregir en la misma rama, crear nuevos commits y publicarlos; la PR se actualiza.
   Si hay conflictos, resolverlos con el equipo y volver a revisar las comprobaciones.
7. La persona autorizada integra la PR cuando se cumplan los requisitos y revisa
   Actions después del merge. Para cambios descartados, cerrar sin integrar y explicar la razón.

**Referencias reales integradas:**

| PR | Origen → destino | Ejemplo de alcance |
|---|---|---|
| [#30](https://github.com/lgonzalo23/noir/pull/30) | `feature/mejoras-sistema` → `develop` | Sistema integral y automatización CI/CD. |
| [#31](https://github.com/lgonzalo23/noir/pull/31) | `develop` → `main` | Integración de la versión del sistema para publicación. |
| [#32](https://github.com/lgonzalo23/noir/pull/32) | `feature/distribucion-ghcr` → `develop` | Distribución GHCR y documentación técnica. |
| [#33](https://github.com/lgonzalo23/noir/pull/33) | `develop` → `main` | Consolidación final en el commit `49a96da`. |

Las listas y notas de una PR reflejan su momento de redacción. Para comprobar el
resultado, consultar su estado Merged y sus ejecuciones de Actions, no solo el texto inicial.

## 6. Gestión de Issues

**Finalidad:** registrar tareas, incidencias y criterios de aceptación con trazabilidad.

1. Abrir [Issues](https://github.com/lgonzalo23/noir/issues) y consultar las pestañas
   Open/Closed o buscar, por ejemplo, `is:issue is:closed`.
2. Antes de crear otra tarea, comprobar si ya existe. Para trabajo nuevo, seleccionar
   New issue y describir objetivo, alcance, pasos de reproducción si es un error y criterios de aceptación.
3. Asignar responsable, etiquetas, proyecto y sprint/milestone según la planificación.
   En Noir existen etiquetas como `Feature`, `Bug`, `Tarea` y `Documentación`.
4. Relacionar commits o PR con `#numero` y comentar evidencias de implementación y pruebas.
5. Actualizar el tablero y la lista de aceptación. Cerrar solo cuando el equipo
   haya revisado el resultado; si cambia el alcance, dejar la decisión explícita.

**Ejemplos:** [#1: configurar backend](https://github.com/lgonzalo23/noir/issues/1),
[#23: diseño responsive](https://github.com/lgonzalo23/noir/issues/23) y
[#24: documentación y manual](https://github.com/lgonzalo23/noir/issues/24).
La entrega registra **25 Issues cerrados**, organizados en cuatro sprints.

El estado Closed del Issue, la columna del proyecto y el texto de su descripción
son elementos diferentes. Algunos cuerpos conservan “Estado: Backlog” o checklists
sin marcar aunque el Issue esté cerrado. No interpretar esos textos como el estado
actual del tablero ni como evidencia de que todo el alcance original se implementó.
Por ejemplo, tareas históricas mencionan alquileres o reportes; el alcance real
se consulta en el README, la versión entregada y sus pruebas.

Las referencias `#numero` no cierran tareas por sí solas. Palabras como `Closes`
pueden cerrar Issues al integrarse en la rama predeterminada; una PR hacia
`develop` no equivale a integrar en `main`. Revisar el alcance antes de emplearlas.

## 7. Gestión del proyecto mediante Kanban y Gantt

**Finalidad:** visualizar avance, prioridades y calendario, sin confundir la
planificación original con fechas reales de implementación.

1. Entrar en [Projects del repositorio](https://github.com/lgonzalo23/noir/projects)
   y seleccionar el proyecto de Noir vinculado. Si no aparece, comprobar el acceso
   con el responsable; no crear un tablero duplicado.
2. Abrir la vista Kanban. Sus columnas confirmadas son:

| Columna | Uso práctico |
|---|---|
| Backlog | Trabajo identificado y todavía no seleccionado. |
| To Do | Trabajo preparado para un sprint. |
| In Progress | Trabajo en ejecución. |
| In Review | Trabajo pendiente de revisión o validación. |
| Done | Trabajo registrado como terminado por el equipo. |

3. Abrir una tarjeta para consultar su Issue, responsable, sprint y criterios.
   Moverla de columna cuando cambie su estado y guardar los cambios de vista si corresponde.
4. Filtrar por sprint o responsable para revisar carga y prioridades. En la
   planificación registrada hay cuatro sprints, con 6, 6, 6 y 7 Issues respectivamente.
5. Para la vista temporal denominada Gantt, abrir la vista correspondiente del
   proyecto. En GitHub Projects, el diseño nativo de línea de tiempo es **Roadmap**:
   si se configura una vista, seleccionar ese diseño y los campos de inicio y fin.
6. Consultar el período original **21/09/2026–13/12/2026**, ajustar el zoom y revisar
   los elementos de cada sprint. Cambiar fechas solo si existe un acuerdo y
   registrar el motivo; no sustituir retrospectivamente el calendario original.
7. Para revisar el cierre, quitar filtros que oculten elementos y comprobar el
   estado registrado: **25 Issues en Done**, según el tablero confirmado para la entrega.

Una vista Board agrupa por estado y una Roadmap utiliza campos de fecha o iteración.
Las fechas escritas únicamente en el cuerpo de un Issue no crean automáticamente
su barra temporal. Consultar la [ayuda oficial de vistas](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/changing-the-layout-of-a-view)
y la [configuración de fechas de Roadmap](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/customizing-the-roadmap-layout).

**Ejemplo Noir:** localizar el [Issue #25](https://github.com/lgonzalo23/noir/issues/25),
“Preparar versión y demostración final del sistema”, en el sprint 4. Sus fechas
planificadas forman parte del calendario original, no prueban cuándo se ejecutó cada actividad.
Done y Closed representan el registro de gestión; no certifican por sí solos
que todas las funcionalidades inicialmente propuestas estén en `v1.0.0`.

## 8. Gestión de Tags y Releases

**Finalidad:** identificar una versión de código y acompañarla de notas de entrega.
Un tag apunta a una revisión; una Release publica información asociada a un tag.

1. Abrir [Tags](https://github.com/lgonzalo23/noir/tags) y
   [Releases](https://github.com/lgonzalo23/noir/releases).
2. Consultar [Noir v1.0.0 — Versión estable](https://github.com/lgonzalo23/noir/releases/tag/v1.0.0),
   revisar sus funcionalidades, validaciones y enlaces.
3. Verificar localmente la revisión, sin cambiar el tag ni la Release:

```sh
git tag --list
git show --no-patch v1.0.0
git rev-parse 'v1.0.0^{commit}'
```

El resultado confirmado es `49a96da34c57ebce3c577c1f846e4f6c375e697e`.
La Release ya publicada no debe eliminarse, moverse o sobrescribirse para incorporar este manual.

4. Para una **versión futura**, acordar un número nuevo y un commit validado.
   Ejemplo orientativo: `v1.0.1` no se afirma como publicado; sustituir
   `SHA_VALIDADO` por el commit elegido antes de ejecutar:

```sh
git tag -a v1.0.1 SHA_VALIDADO -m "Versión 1.0.1 de Noir"
git push origin v1.0.1
```

5. En Releases → Draft a new release, seleccionar ese nuevo tag, redactar cambios,
   limitaciones y evidencias y revisar antes de publicar. No incluir secretos.
   Estas acciones corresponden al responsable de la siguiente entrega, no a la actual.

Los workflows de publicación existentes se activan por push a `main`, no por
crear un tag. El tag Git `v1.0.0` tampoco implica que exista una etiqueta Docker
`v1.0.0`: las etiquetas configuradas para GHCR son `latest` y `sha-<SHA completo>`.

## 9. Automatización mediante GitHub Actions

**Finalidad:** comprobar la calidad y seguir las publicaciones asociadas al código integrado.

1. Abrir [Actions](https://github.com/lgonzalo23/noir/actions).
2. Elegir el workflow y localizar la ejecución por rama, evento y SHA. No asumir
   que una ejecución antigua valida los cambios de otra revisión.

| Workflow | Evento | Qué revisar |
|---|---|---|
| [ci.yml](https://github.com/lgonzalo23/noir/actions/workflows/ci.yml) | Push/PR hacia `develop` | Java original, backend con H2 y sintaxis JavaScript. |
| [qa.yml](https://github.com/lgonzalo23/noir/actions/workflows/qa.yml) | PR hacia `main` o llamada reutilizable | Pruebas, imágenes, Compose temporal, salud y ambas suites E2E. |
| [cd.yml](https://github.com/lgonzalo23/noir/actions/workflows/cd.yml) | Push a `main` | QA del mismo commit y despliegue de Pages. |
| [cd-docker.yml](https://github.com/lgonzalo23/noir/actions/workflows/cd-docker.yml) | Push a `main` | QA del mismo commit y publicación de ambas imágenes GHCR. |

3. Abrir un job y sus pasos para identificar la primera comprobación fallida.
   Corregir la causa en una rama y volver a validar, sin desactivar pruebas para obtener éxito.
4. Ante un fallo de QA, consultar sus artefactos de diagnóstico saneados, disponibles
   durante siete días según el workflow. No compartir logs con información sensible.
5. Con permisos suficientes, usar Re-run jobs para reintentar una ejecución cuando
   la causa sea transitoria. No confundir un reintento con una corrección de código.
6. Tras integrar en `main`, comprobar por separado Pages y GHCR: los dos workflows
   reutilizan QA mediante `needs: validate`; no se ejecutan secuencialmente entre sí.

**Ejemplo Noir:** partir de la [PR #33](https://github.com/lgonzalo23/noir/pull/33)
y buscar las ejecuciones del commit `49a96da`. El estado confirmado de la entrega
incluye los cuatro workflows satisfactorios y 53 pruebas backend aprobadas, además
de las pruebas Java originales y ambas suites Playwright. Las advertencias de
obsolescencia observadas no impidieron su ejecución; siguen siendo un asunto de mantenimiento.
Los comandos locales y detalles del entorno QA están en la
[guía técnica](DOCUMENTACION_TECNICA.md#7-pruebas-y-automatización).

## 10. Distribución mediante GitHub Packages y GHCR

**Finalidad:** obtener imágenes publicadas sin compilar el código del proyecto.
GHCR es el registro de contenedores integrado con GitHub Packages; una imagen
no equivale al código descargado desde una Release.

1. Abrir [Packages del repositorio](https://github.com/lgonzalo23/noir/packages)
   y seleccionar el paquete frontend o backend vinculado.
2. Consultar sus versiones, etiquetas y metadatos de origen/revisión. Elegir la
   misma etiqueta SHA para ambas imágenes cuando se necesite repetir una entrega.
3. Descargar las imágenes públicas; no requieren credenciales personales para pull:

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:latest
docker pull ghcr.io/lgonzalo23/noir/backend-app:latest
```

4. Recordar que `latest` puede avanzar. Para una revisión concreta, usar la
   etiqueta `sha-<SHA completo>` publicada, no asumir que `latest` sigue apuntando a `v1.0.0`.
5. Ejecutar la distribución con `compose.ghcr.yaml` y credenciales locales propias
   siguiendo la [sección Docker/GHCR](DOCUMENTACION_TECNICA.md#32-distribución-mediante-imágenes-ghcr).
   No reconstruir las imágenes ni reutilizar secretos del entorno público.

**Ejemplo Noir:** `cd-docker.yml` publica automáticamente
`ghcr.io/lgonzalo23/noir/frontend-app` y `ghcr.io/lgonzalo23/noir/backend-app`
cuando el push a `main` supera sus validaciones. Utiliza `GITHUB_TOKEN` con permisos
de publicación; no es necesario copiar ese token a los archivos del frontend.

**Límite de la automatización:** publicar en GHCR no actualiza automáticamente
Azure. La selección de imagen, revisión y configuración de Container Apps se
realiza manualmente; no existe un workflow de despliegue Azure en el repositorio.
La infraestructura y sus limitaciones se describen en la
[documentación técnica](DOCUMENTACION_TECNICA.md#82-azure-implementación-manual).

## 11. Despliegue mediante GitHub Pages

**Finalidad:** publicar el frontend estático y comprobar su conexión con la API.

1. Con permisos administrativos, consultar Settings → Pages y comprobar que la
   fuente sea GitHub Actions. No activar otro mecanismo de publicación paralelo.
2. En Settings → Secrets and variables → Actions → Variables, revisar
   `PUBLIC_API_URL`. Su valor es la URL HTTPS de la API terminada en `/api`;
   no es una contraseña ni debe apuntar a localhost.
3. Al integrar cambios en `main`, seguir `cd.yml` en Actions. El script de
   preparación copia el frontend e inyecta esa variable; si falta o es inválida,
   detiene la publicación. No editar el código para introducir secretos.
4. Comprobar el job de despliegue y abrir
   [https://lgonzalo23.github.io/noir/](https://lgonzalo23.github.io/noir/).
5. Verificar navegación, recursos y catálogo. La ruta del repositorio es `/noir/`;
   conservar enlaces relativos y el origen de Pages autorizado en CORS del backend.
6. Si falla la publicación, consultar Actions. Si la web carga pero falla la API,
   revisar su dirección, disponibilidad y CORS; Pages no ejecuta Java ni MySQL.

**Ejemplo Noir:** Pages y el frontend Azure consumen la misma API y base de datos.
El estado confirmado incluye Pages validado funcionalmente y 13 de 13 pruebas
manuales Azure aprobadas. Un arranque en frío de Container Apps puede demorar
la primera respuesta; no equivale por sí solo a un fallo de publicación estática.

El despliegue automático de Pages, la publicación automática en GHCR y la
implementación manual de contenedores en Azure son operaciones distintas.
Para las direcciones y configuración existentes, consultar el
[README](../README.md#9-despliegue-en-azure-y-github-pages) y la
[guía técnica de Pages](DOCUMENTACION_TECNICA.md#81-github-pages-despliegue-automático).
Este manual no modifica la configuración, las versiones ni los servicios publicados.
