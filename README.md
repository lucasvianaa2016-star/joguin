# Tri-Language Complex Game Pack

Este repositório inclui **três versões** de um jogo "Asteroid Commander":

1. **HTML**: estrutura da página web (`web/index.html`)
2. **JavaScript**: motor completo do jogo no canvas (`web/game.js`)
3. **C++**: versão estratégica em turno no terminal (`cpp/main.cpp`)

## 1) Web (HTML + JS)

```bash
cd web
python3 -m http.server 8000
```

Abra `http://localhost:8000`.

### Controles
- `A`/`D`: rotacionar nave
- `W`: acelerar
- `Space`: atirar
- `Shift`: dash
- `P`: pausar
- `R`: reiniciar após game over

## 2) C++ (terminal)

```bash
g++ -std=c++17 -O2 -Wall -Wextra -pedantic cpp/main.cpp -o asteroid_commander
./asteroid_commander
```

### Mecânicas
- Gestão de energia e escudos
- Eventos aleatórios com risco/recompensa
- Upgrade de armas, escudo e motor
- Múltiplas fases com dificuldade progressiva
