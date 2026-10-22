@echo off
chcp 65001 >nul
title Shaliach - publicar atualizacao
cd /d "%~dp0"
set "LOG=%~dp0publicar-log.txt"

echo.
echo  == Enviando alteracoes para o GitHub ==
echo.

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 goto :semgit

rem (os avisos de "LF will be replaced by CRLF" sao normais e ficam escondidos)
git add . > "%LOG%" 2>&1
if errorlevel 1 goto :erroadd
git diff --cached --quiet
if not errorlevel 1 goto :enviar

set "MSG="
set /p MSG="Descreva a mudanca (enter para 'atualizacao'): "
if "%MSG%"=="" set "MSG=atualizacao"
git commit -q -m "%MSG%"
if errorlevel 1 goto :errocommit

:enviar
rem Envia tambem quando a mudanca ja foi gravada antes mas o envio falhou
set "FALTA=0"
for /f %%n in ('git rev-list --count origin/main..HEAD 2^>nul') do set "FALTA=%%n"
if "%FALTA%"=="0" goto :nada

echo  Enviando...
git push > "%LOG%" 2>&1
if errorlevel 1 goto :erroenvio
type "%LOG%"
echo.
echo  Pronto. O Cloudflare republica sozinho em cerca de 1 minuto.
echo.
pause
exit /b 0

:nada
echo  Nada mudou desde o ultimo envio.
echo.
pause
exit /b 0

:semgit
echo  ERRO: esta pasta ainda nao foi conectada ao GitHub.
echo  Rode primeiro os comandos do arquivo COMANDOS-GIT.md
echo.
pause
exit /b 1

:erroadd
type "%LOG%"
echo.
echo  Deu erro ao separar os arquivos. Mande uma foto desta janela no chat.
echo.
pause
exit /b 1

:errocommit
echo.
echo  Deu erro ao gravar a mudanca. Mande uma foto desta janela no chat.
echo.
pause
exit /b 1

:erroenvio
type "%LOG%"
echo.
echo  ======================================================
echo   DEU ERRO NO ENVIO. A mensagem esta acima e tambem foi
echo   salva no arquivo publicar-log.txt, aqui nesta pasta.
echo   Mande esse arquivo (ou uma foto desta janela) no chat.
findstr /i /c:"rejected" /c:"fetch first" /c:"non-fast-forward" "%LOG%" >nul
if errorlevel 1 goto :fimerro
echo.
echo   Motivo: o GitHub tem uma versao mais nova do que esta
echo   pasta. NAO force o envio: isso apagaria o que esta no
echo   site. Peca no chat para juntar as duas versoes.
:fimerro
echo  ======================================================
echo.
pause
exit /b 1
