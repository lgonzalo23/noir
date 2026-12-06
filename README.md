# Noir — Sistema web de reservas de vehículos

## 1. Descripción del proyecto

Noir es un sistema web de reservas de vehículos desarrollado como caso académico
para el curso universitario **Herramientas de Desarrollo**. Incluye un portal de
clientes y un panel administrativo, conectados a una API REST y una base de datos.

## 2. Objetivo del proyecto académico

Implementar un sistema de control de versiones con **Git y GitHub** para gestionar
el desarrollo de Noir. El software constituye la base práctica para demostrar el
uso de ramas, commits, Pull Requests, integración de cambios, revisión del código
y automatización de pruebas, publicación y despliegue.

## 3. Funcionalidades implementadas

- Registro, inicio de sesión, perfil y roles `CLIENTE` y `ADMIN` mediante JWT.
- Catálogo con fotografías de nueve vehículos y filtros por marca, categoría y precio.
- Cotización y cálculo de costos, validación de fechas y disponibilidad.
- Registro, consulta y cancelación de reservas propias; control de concurrencia.
- Panel administrativo con indicadores y gestión de vehículos, usuarios y reservas.
- Interfaz adaptable, confirmaciones y mensajes de validación y error.

El alcance implementado no incluye pagos, devoluciones, multas ni recuperación
de contraseñas.

## 4. Tecnologías utilizadas

| Área | Tecnologías |
|---|---|
| Control de versiones y colaboración | Git, GitHub, ramas y Pull Requests |
| Frontend | HTML5, CSS, JavaScript, Bootstrap 5 y Bootstrap Icons |
| Backend | Java 21, Spring Boot, Spring Security, JWT, JPA y Maven Wrapper |
| Persistencia | MySQL 8.4; H2 para pruebas automatizadas |
| Contenedores y distribución | Docker, Docker Compose, Nginx y GHCR |
| Automatización y pruebas | GitHub Actions, Spring Boot Test y Playwright |
| Despliegue | GitHub Pages, Azure Container Apps y Azure Database for MySQL |

## 5. Estructura del repositorio

```text
.github/workflows/       Cuatro workflows de GitHub Actions
backend/                 API Spring Boot, Maven Wrapper, Dockerfile y pruebas
src/ y test/             Módulo Java original y sus pruebas
public/                  Frontend, recursos locales y créditos
nginx/                   Configuración del proxy inverso
tests/                   Suites E2E y utilidades de CI/QA
docs/                    Documentación técnica
Dockerfile               Imagen del frontend
compose.yaml             Entorno local construido desde el código
compose.ghcr.yaml        Distribución con imágenes publicadas
.env.example             Variables de ejemplo para desarrollo
.env.ghcr.example        Variables de ejemplo para distribución
```

## 6. Estrategia de ramas y control de versiones

- **`main`**: integra versiones revisadas que activan publicación y despliegue.
- **`develop`**: integra el trabajo de desarrollo y recibe las comprobaciones de CI.
- **`feature/*`**: aísla cambios concretos; por ejemplo, `feature/distribucion-ghcr`.
- Los cambios se registran mediante commits y se integran mediante Pull Requests.
  El flujo habitual es `feature/* → develop → main`.

Git conserva el historial del proyecto; GitHub permite revisar e integrar cambios
y consultar los resultados automatizados. Las reglas de protección de ramas se
administran en GitHub, no mediante los archivos del repositorio.

## 7. Automatización CI/CD

| Workflow | Activación | Responsabilidad |
|---|---|---|
| `ci.yml` | Push y PR hacia `develop` | Pruebas Java originales, backend con H2 y sintaxis JavaScript. |
| `qa.yml` | PR hacia `main` o llamada reutilizable | Pruebas, construcción Docker, entorno temporal y E2E de cliente y administrador. |
| `cd.yml` | Push a `main` | QA del mismo commit y despliegue automático del frontend en GitHub Pages. |
| `cd-docker.yml` | Push a `main` | QA del mismo commit y publicación automática de ambas imágenes en GHCR. |

Los workflows de publicación dependen explícitamente de QA; no presuponen un
orden entre workflows independientes. Las imágenes reciben etiquetas `latest`
y `sha-<SHA completo>`. **La implementación de los contenedores en Azure es manual**
y está separada de estas automatizaciones.

Estado confirmado: **53 pruebas automatizadas del backend aprobadas**, pruebas
Java originales y suites Playwright de cliente y administrador aprobadas,
**13 de 13 pruebas funcionales manuales en Azure aprobadas**, GitHub Pages validado
funcionalmente y los cuatro workflows CI/CD ejecutados satisfactoriamente.

## 8. Instalación y ejecución con Docker

Se ofrecen dos entornos independientes:

| Modalidad | Configuración | Acceso local |
|---|---|---|
| Desarrollo desde el código | `compose.yaml` y `.env`, con `FRONTEND_PORT=8081` | [localhost:8081](http://localhost:8081/) |
| Distribución sin reconstrucción | `compose.ghcr.yaml` y `.env.ghcr` | [localhost:8082](http://localhost:8082/) |

Requisitos: Docker Desktop con contenedores Linux y Docker Compose. Para la
modalidad GHCR, configurar `.env.ghcr` a partir de `.env.ghcr.example`, descargar
las imágenes y ejecutar:

```sh
docker pull ghcr.io/lgonzalo23/noir/frontend-app:latest
docker pull ghcr.io/lgonzalo23/noir/backend-app:latest
docker pull mysql:8.4
docker compose --env-file .env.ghcr -f compose.ghcr.yaml up -d --no-build --pull never --wait
```

Las contraseñas y el secreto JWT deben completarse localmente, sin versionarlos.
Los dos entornos utilizan redes y volúmenes separados. Consultar la
[guía técnica de instalación](docs/DOCUMENTACION_TECNICA.md#3-instalación-con-docker)
para configurar variables, crear una instalación nueva, seleccionar SHA,
consultar logs y detener o recrear servicios conservando los datos.

## 9. Despliegue en Azure y GitHub Pages

| Componente | Dirección o servicio |
|---|---|
| Frontend en GitHub Pages | [lgonzalo23.github.io/noir](https://lgonzalo23.github.io/noir/) |
| Frontend en Azure | [noir-frontend](https://noir-frontend.thankfulcoast-f46e7f31.chilecentral.azurecontainerapps.io) |
| Backend en Azure | [noir-backend](https://noir-backend.thankfulcoast-f46e7f31.chilecentral.azurecontainerapps.io) |
| Base de datos de Azure | Azure Database for MySQL |

Frontend y backend están implementados en **Azure Container Apps**, región
**Chile Central**, con mínimo **0** y máximo **1** réplica por aplicación. Pueden
requerir tiempo de arranque al recibir tráfico después de escalar a cero; esto
no implica que todos los recursos de Azure tengan costo cero.

GitHub Pages se despliega automáticamente con `cd.yml`, usando `PUBLIC_API_URL`
para conectar con la API pública. GHCR recibe automáticamente las imágenes desde
`cd-docker.yml`. La selección de imágenes y configuración de las aplicaciones de
Azure se realiza manualmente. No existe un workflow de despliegue a Azure.

Limitaciones académicas: posibles arranques en frío, verificación de costos y
crédito estudiantil pendiente, y advertencias de obsolescencia en GitHub Actions
que no impidieron su ejecución. La configuración detallada está en la guía técnica.

## 10. Documentación y enlaces del proyecto

- [Manual de usuario de GitHub](docs/MANUAL_USUARIO_GITHUB.md): procedimientos de
  control de versiones, planificación, integración y publicación del proyecto.
- [Documentación técnica](docs/DOCUMENTACION_TECNICA.md): configuración, endpoints,
  reglas de negocio, pruebas, Docker, GHCR y detalles de despliegue.
- [Repositorio en GitHub](https://github.com/lgonzalo23/noir).
- [Ejecuciones de GitHub Actions](https://github.com/lgonzalo23/noir/actions).
- [Créditos de imágenes](public/creditos.html) y [fuentes y licencias](public/img/creditos.json).
- Licencias de [Bootstrap](public/vendor/bootstrap/LICENSE) y
  [Bootstrap Icons](public/vendor/bootstrap-icons/LICENSE), conservadas en el repositorio.
