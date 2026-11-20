# Sistema de Evaluación Institucional - Backend (SEV Veracruz)

Servidor API REST para la plataforma institucional de evaluación y seguimiento educativo de la **Secretaría de Educación de Veracruz (SEV)**. Desarrollado con Node.js, Express y MySQL.

---

## 📋 Requisitos

- **Node.js** v18+ (recomendado LTS)
- **MySQL** 8.0+ o contenedor Docker con MySQL
- **npm** o gestor de paquetes compatible

---

## 🚀 Puesta en marcha rápida

### 1. Clonar el repositorio
```bash
git clone https://github.com/GELAN13/sistema-sep-evaluacion-backend.git
cd sistema-sep-evaluacion-backend
```

### 2. Configurar variables de entorno
Copia el archivo `.env.example` como `.env` y ajusta las credenciales de tu base de datos:
```bash
cp .env.example .env
```
Ejemplo de configuración:
```ini
PORT=4000
NODE_ENV=development

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=secret
DB_NAME=sistema_sep_evaluacion
DB_CONNECTION_LIMIT=10

JWT_SECRET=tu_clave_secreta_super_segura_de_al_menos_32_caracteres
JWT_EXPIRES_IN=8h

CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

### 3. Instalar dependencias
```bash
npm install
```

### 4. Restaurar la base de datos
Importa el dump oficial con los datos de Veracruz:
```bash
# Vía MySQL CLI:
mysql -u root -p sistema_sep_evaluacion < database/sistema_sep_evaluacion.dump

# O si utilizas Docker (ejemplo contenedor sep-equipo):
docker exec -i sep-equipo mysql -u root -psecret sistema_sep_evaluacion < database/sistema_sep_evaluacion.dump
```
*(También se incluye el script completo en `database.sql` si prefieres inicializar desde cero).*

### 5. Iniciar el servidor
```bash
# Modo desarrollo con recarga automática:
npm run dev

# O modo producción:
npm start

# O en Windows, doble clic en:
iniciar-sistema.bat
```

---

## 🔑 Cuentas de demostración (Veracruz)

Contraseña de todas las cuentas: `123456`

| Rol | Correo | Entidad / Ámbito |
| :--- | :--- | :--- |
| **Autoridad SEV** | `admin@sev.gob.mx` | Dirección General de Educación Universitaria - SEV |
| **Subsistema / Universidad** | `rectoria@uv.mx` | Universidad Veracruzana |
| **Facultad / Plantel** | `fca@uv.mx` | Facultad de Contaduría y Administración (Xalapa) |
| **Universidad Particular RVOE** | `rectoria@ucc.mx` | Universidad Cristóbal Colón |

---

## 🏛️ Características de la API

- **Autenticación JWT y control de acceso por roles (RBAC)**.
- **Filtros oficiales para la SEV**:
  - Instituciones Públicas (Estatales y Federales).
  - Universidades Privadas con RVOE (SEV Estatal / SEP Federal).
  - Regiones y Municipios del Estado de Veracruz.
- **Cálculo automatizado de KPIs e índices** en los 6 ejes estratégicos.
