# Worker de licencias de RADICAL KRICKER

Cloudflare Worker + KV que valida claves de **Payhip** y liga **una clave = un equipo**. Es gratis (plan Free de Cloudflare) y no necesita servidor propio. Basado en la arquitectura de la guía maestra de licencias de Radical Records.

**Nunca** escribas product-secret-keys, `ADMIN_TOKEN` ni tokens de Cloudflare en el código, el repositorio, los logs ni el chat. Solo como *Secrets* en Cloudflare.

## Cómo encaja

```
Cliente compra en Payhip ──► email con CLAVE
Plugin (hilo en segundo plano) ──POST JSON──► Worker ──GET /api/v2/license/verify──► Payhip
                                              └──► KV: lic:<sha256(clave)> → {device, last_seen}
```

El plugin nunca conoce los secretos de Payhip. El KV guarda solo hashes y fechas, nunca la clave ni el email.

## Contrato

Petición `POST` JSON: `{ "action", "license_key", "device_id" (64 hex), "platform", "app_edition":"kricker" }`.

| Acción | Quién la llama | Efecto |
|---|---|---|
| `activate` | plugin, al pegar la clave | pregunta a Payhip y liga la clave a este equipo |
| `verify` | plugin, al cargar y cada 6 h | igual que activate; renueva «visto por última vez» |
| `deactivate` | botón «Desactivar en este equipo» | libera la clave |
| `reset` | solo soporte (`Authorization: Bearer <ADMIN_TOKEN>`) | libera una clave a la fuerza |
| `demo` | plugin sin licencia | recuerda el primer arranque del equipo; evita reiniciar la demo reinstalando |

Respuesta: `{ "success": true, "edition", "expires_at" }` o `{ "success": false, "code", "error" }`. Códigos: `invalid`, `unavailable` (Payhip caído, HTTP 503, **nunca** se trata como inválida), `wrong_edition`, `expired`, `in_use`, `not_owner`, `bad_request`, `unauthorized`.

## Puesta en marcha (una vez)

1. Cuenta gratuita en https://dash.cloudflare.com y, en tu equipo, `npm install -g wrangler` y `wrangler login`.
2. `wrangler kv namespace create LICENSES` y pega el `id` en `wrangler.toml`.
3. Secrets (el comando te pide el valor sin mostrarlo):
   ```bash
   wrangler secret put PAYHIP_SECRET     # product-secret-key del producto en Payhip (varias, separadas por comas)
   wrangler secret put ADMIN_TOKEN       # genera uno con: openssl rand -hex 32 ; guárdalo en tu gestor de contraseñas
   ```
4. `wrangler deploy`. Obtienes `https://kricker-license.<tu-cuenta>.workers.dev`. Esa URL va dentro del plugin y no debe cambiar.
5. Compila el plugin con esa URL (ver más abajo) y haz la prueba real completa.

### Variables opcionales

| Nombre | Tipo | Para qué |
|---|---|---|
| `PAYHIP_PRODUCTS` | Secret | JSON `[{"secret":"…","edition":"kricker","days":365}]` para productos con duración distinta |
| `DAYS` | Text | Duración en días de los productos de `PAYHIP_SECRET` (0 o ausente = permanente) |
| `LEGACY_BEFORE` | Text | Fecha ISO: las compras anteriores son permanentes |
| `OWN_KEYS` | Secret | `CLAVE:kricker,OTRA:kricker` — claves propias permanentes (regalos, creador) |
| `STALE_DAYS` | Text | Opcional. Días sin verse tras los que se libera un equipo. Sin definir o 0: nunca se libera solo |
| `DEMO_DAYS` | Text | Días de demo (por defecto 7; debe coincidir con `KRICKER_DEMO_DAYS` del plugin) |

Tras cambiar secretos o variables, vuelve a hacer deploy.

## Payhip

1. Crea el producto digital y activa **License keys → Enable software license keys**.
2. Copia su *product secret key* directamente a Cloudflare (paso 3).
3. Para pruebas y regalos: **Coupons** → 100 % de descuento, 1 uso, limitado a ese producto.
4. Licencias de 3 o 12 meses: un producto de Payhip por duración (no suscripción) y `PAYHIP_PRODUCTS`.

## Compilar el plugin con licencias

```bat
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release ^
  -DKRICKER_LICENSE_URL=https://kricker-license.<tu-cuenta>.workers.dev ^
  -DKRICKER_BUY_URL=https://payhip.com/b/<id> -DKRICKER_DEMO_DAYS=7
```

Con `KRICKER_LICENSE_URL` vacío (por defecto) el plugin es totalmente abierto y no hace ninguna petición de red.

## Pruebas

```bash
node --test worker/test_worker.mjs                      # 18 pruebas con Payhip y KV simulados
WORKER_URL=… LICENSE_KEY=… ADMIN_TOKEN=… bash worker/smoke_test.sh   # prueba en vivo
```

## Soporte

- **«Se me rompió el ordenador»**: `curl -s -X POST <URL> -H "Content-Type: application/json" -H "Authorization: Bearer $ADMIN_TOKEN" -d '{"action":"reset","license_key":"<CLAVE>"}'`. La clave nunca se libera sola.
- **Reembolso**: en Payhip la clave pasa a `enabled:false`; en la siguiente verificación el plugin lo registra y el efecto se aplica al reiniciar el plugin.

## Límites conocidos

- KV tarda hasta ~60 s en propagarse: dos activaciones simultáneas en sitios distintos podrían colarse (caso extremo).
- Plan gratuito: 100.000 peticiones/día y 1.000 escrituras/día de KV (el Worker solo escribe al ligar un equipo o cada 12 h).
- Esto frena el reparto de claves, no el crackeo del plugin.
