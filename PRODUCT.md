# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Personas que buscan una quedada de senderismo en Barcelona y Catalunya y quieren apuntarse, sobre todo desde el móvil. Secundarios (según el código): organizadores y administradores.

## Product Purpose
Encontrar rutas y quedadas, inscribirse con control de plazas y lista de espera, y confirmar asistencia.

## Capabilities and Constraints
Frontend en React servido como estático por el Express existente. La CSP por defecto de helmet se mantiene (sin scripts ni manejadores en línea). Interfaz en español. La API no cambia.

## Evidence on Hand
Rutas del seed (datos orientativos de Wikiloc, atribuidos en src/lib/seed.ts). No hay fotos propias, testimonios ni cifras de uso: no inventarlos.
