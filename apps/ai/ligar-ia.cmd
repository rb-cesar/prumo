@echo off
rem A IA do chat no PC: so o tunel a alcanca, roda no processador e sai da memoria depois de 5 minutos parada.
llama-server --model "%~dp0prumo.gguf" --host 127.0.0.1 --port 8080 --ctx-size 4096 --device none --sleep-idle-seconds 300
pause
