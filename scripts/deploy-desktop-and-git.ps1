$ErrorActionPreference = "Stop"

$workspace = "C:\Users\angel\sistema-sep-evaluacion"
$desktop = "C:\Users\angel\Desktop"
$backendDest = Join-Path $desktop "sistema-sep-evaluacion-backend"
$frontendDest = Join-Path $desktop "sistema-sep-evaluacion-frontend"
$dumpSrc = Join-Path $workspace "backend\database\sistema_sep_evaluacion.dump"
$dumpDest = Join-Path $desktop "sistema_sep_evaluacion.dump"

Write-Host "=================================================="
Write-Host " 1. Copiando archivo .dump al Escritorio..."
Write-Host "=================================================="
if (Test-Path $dumpSrc) {
    Copy-Item -Path $dumpSrc -Destination $dumpDest -Force
    Write-Host "[OK] Dump copiado en: $dumpDest"
} else {
    Write-Warning "No se encontro el archivo $dumpSrc"
}

Write-Host "`n=================================================="
Write-Host " 2. Copiando backend a $backendDest..."
Write-Host "=================================================="
if (-not (Test-Path $backendDest)) {
    New-Item -ItemType Directory -Path $backendDest -Force | Out-Null
}

$backendSrc = Join-Path $workspace "backend"
robocopy $backendSrc $backendDest /E /XD "node_modules" ".git" /XF "*.log" /NFL /NDL /NJH /NJS
if ($LASTEXITCODE -ge 8) {
    throw "Error en robocopy backend. Exit code: $LASTEXITCODE"
}
Write-Host "[OK] Backend copiado correctamente."

Write-Host "`n=================================================="
Write-Host " 3. Copiando frontend a $frontendDest..."
Write-Host "=================================================="
if (-not (Test-Path $frontendDest)) {
    New-Item -ItemType Directory -Path $frontendDest -Force | Out-Null
}

$frontendSrc = Join-Path $workspace "frontend"
robocopy $frontendSrc $frontendDest /E /XD "node_modules" ".git" /XF "*.log" /NFL /NDL /NJH /NJS
if ($LASTEXITCODE -ge 8) {
    throw "Error en robocopy frontend. Exit code: $LASTEXITCODE"
}
Write-Host "[OK] Frontend copiado correctamente."

Write-Host "`n=================================================="
Write-Host " 4. Inicializando Git y subiendo Backend a GitHub..."
Write-Host "=================================================="
Push-Location $backendDest
try {
    if (-not (Test-Path ".git")) {
        git init
    }
    git branch -M main
    
    # Configurar remote
    $currentRemotes = git remote
    if ($currentRemotes -contains "origin") {
        git remote set-url origin https://github.com/GELAN13/sistema-sep-evaluacion-backend.git
    } else {
        git remote add origin https://github.com/GELAN13/sistema-sep-evaluacion-backend.git
    }
    
    git add -A
    git status --short
    git commit -m "feat: Sistema de Evaluacion Institucional SEV Veracruz - Backend API REST"
    Write-Host "Empujando Backend a origin main..."
    git push -u origin main --force
    Write-Host "[OK] Backend empujado exitosamente a GitHub."
} catch {
    Write-Error "Error durante git backend: $_"
} finally {
    Pop-Location
}

Write-Host "`n=================================================="
Write-Host " 5. Inicializando Git y subiendo Frontend a GitHub..."
Write-Host "=================================================="
Push-Location $frontendDest
try {
    if (-not (Test-Path ".git")) {
        git init
    }
    git branch -M main
    
    $currentRemotes = git remote
    if ($currentRemotes -contains "origin") {
        git remote set-url origin https://github.com/GELAN13/sistema-sep-evaluacion-frontend.git
    } else {
        git remote add origin https://github.com/GELAN13/sistema-sep-evaluacion-frontend.git
    }
    
    git add -A
    git status --short
    git commit -m "feat: Sistema de Evaluacion Institucional SEV Veracruz - Frontend React Vite"
    Write-Host "Empujando Frontend a origin main..."
    git push -u origin main --force
    Write-Host "[OK] Frontend empujado exitosamente a GitHub."
} catch {
    Write-Error "Error durante git frontend: $_"
} finally {
    Pop-Location
}

Write-Host "`n=================================================="
Write-Host " TAREA COMPLETADA CON EXITO "
Write-Host "=================================================="
