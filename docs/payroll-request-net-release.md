# Nómina y solicitudes: neto único

Versión web: `20261208-payrollnet1`.

## Qué cambia

- Las solicitudes activas muestran solicitado, adelantos entregados, descuentos de Nómina, motivo real y neto. El bruto y las comisiones no se editan.
- Los descuentos pendientes de `caja_gestores` se distribuyen por antigüedad de solicitud, hasta cubrir su saldo después de adelantos. El exceso espera otra solicitud. Abrir listas no escribe datos.
- Al pagar se bloquea la cuenta, se comprueba el neto mostrado y se registra qué movimientos se consumieron. Un reintento del mismo pago conserva la fecha y no consume de nuevo.
- Un cambio de descuento o adelanto que cambie el neto exige actualizar y volver a confirmar. Una web antigua no puede marcar pagado sin enviar el neto esperado.
- Pagar desde Nómina usa una transacción, sin borrar caja. Si hay solicitudes activas se paga desde Solicitudes. Si hay movimientos de caja, los botones individuales se sustituyen por el pago total, para no mostrar una comisión bruta como neto.
- Un nombre ambiguo no se asocia automáticamente a ninguna cuenta. Los movimientos nuevos quedan identificados por UUID del gestor.
- El historial nuevo conserva neto y motivos. Los pagos anteriores conservan su importe histórico: no se inventa un neto ni se intenta recuperar dinero ya pagado.

## Activación y comprobación

1. Probar la migración en PostgreSQL temporal nativo (sin Docker), los renderizados y botones en Chrome aislado y las regresiones generales.
2. Publicar `secure-data` preservando todos sus archivos y opciones salvo la nueva entrada administrativa `liquidar_nomina_gestor`.
3. Aplicar `20261208150738_payroll_request_net.sql` en una transacción y comprobar esquema/permisos/funciones. No crear pagos reales de prueba.
4. Publicar web y comprobar GitHub Actions y bytes servidos. La caché ofrece Actualizar ahora; no se fuerza recarga de un pedido abierto.

Pruebas: `node --test tests/payroll-request-net.test.cjs tests/payroll-request-net-db.cjs` y `node tests/payroll-request-net-browser.cjs`.

## Límites

La web registra liquidaciones; no hace transferencias bancarias. No se alteran precios, comisiones, contraseñas, autenticación ni pedidos históricos. Una posible duplicación manual anterior de un mismo descuento en ambos registros requiere revisar el caso concreto; no se borra ni se deduce automáticamente que dos movimientos de igual monto sean el mismo.

La Nómina heredada sigue agrupándose por nombre; si se cambia un nombre con movimientos antiguos abiertos, usar Solicitudes, cuya liquidación se identifica por UUID. El resumen de comisiones liquidadas suma pedidos completamente pagados, sin volver a sumar su solicitud: los pagos parciales heredados no se cuentan allí hasta completar el pedido; sus recibos permanecen en el historial.

## Reversión segura

No borrar `pth_nomina.aplicaciones` ni bajar `aplicado_usd` después de un pago. Ante un incidente, detener nuevas liquidaciones y corregir hacia delante preservando los registros; volver a una UI que solo muestra el bruto no es una reversión segura.
