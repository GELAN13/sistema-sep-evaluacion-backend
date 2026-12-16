# Imagen de producción de la API (SEV Veracruz).
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Usuario sin privilegios: el proceso no necesita root dentro del contenedor.
RUN addgroup -S sep && adduser -S sep -G sep

# Solo dependencias de ejecución (sin Jest, Nodemon ni Supertest).
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Se copian únicamente los scripts operativos. Las semillas de demostración
# (seed, setup-db) no viajan a la imagen de producción.
COPY --chown=sep:sep src ./src
COPY --chown=sep:sep \
  scripts/inicializar-bd-produccion.js \
  scripts/instalar-jobs-bd.js \
  scripts/migrar-instrumento.js \
  scripts/migrar-recuperacion.js \
  scripts/check-db.js \
  scripts/probar-correo.js \
  ./scripts/
COPY --chown=sep:sep database ./database

USER sep
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
