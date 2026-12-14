#!/usr/bin/env bash
set -euo pipefail

echo "=== [1/4] Web Studio TypeScript Lint ==="
npm run lint

echo "=== [2/4] Web Studio Production Build ==="
npm run build

echo "=== [3/4] Project Migration & Save Contract v2 Checks ==="
npm run verify:migration

echo "=== [4/4] .NET 8 Native Debug, Release & Windows Publish ==="
if ! command -v dotnet >/dev/null 2>&1; then
  echo "ERROR: dotnet SDK (.NET 8) is not installed in this environment."
  echo "Run this script in CI (.github/workflows/ci-release.yml) or on a machine with .NET 8 SDK."
  exit 1
fi

dotnet --info
dotnet restore engine-csharp/MakerForge2D.csproj
dotnet build engine-csharp/MakerForge2D.csproj -c Debug --no-restore
dotnet build engine-csharp/MakerForge2D.csproj -c Release --no-restore
dotnet publish engine-csharp/MakerForge2D.csproj \
  -c Release \
  -r win-x64 \
  --self-contained true \
  -p:PublishSingleFile=true \
  -p:AssemblyName=Game \
  -o dist-native/win-x64

if [ ! -f "dist-native/win-x64/Game.exe" ]; then
  echo "ERROR: Standalone Windows binary Game.exe was not generated."
  exit 1
fi

echo "=== ALL BUILD & RELEASE CHECKS PASSED ==="
