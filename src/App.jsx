import { useEffect, useState } from 'react';
import './App.css';

export function procesarPedidoService(input, pedidosExistentes = []) {
  const codigo = (input.codigo ?? '').trim().toUpperCase();
  const cliente = input.cliente ?? '';
  const categoria = (input.categoria ?? '').trim();
  const cantidad = Number(input.cantidad);
  const precioUnitario = Number(input.precioUnitario);

  if (!codigo || !cliente.trim() || !categoria) {
    throw new Error('Todos los campos de texto son obligatorios.');
  }

  if (!Number.isFinite(cantidad) || cantidad <= 0 || !Number.isInteger(cantidad)) {
    throw new Error('La cantidad debe ser un número entero mayor que 0.');
  }

  if (!Number.isFinite(precioUnitario) || precioUnitario < 0) {
    throw new Error('El precio unitario debe ser un número válido mayor o igual a 0.');
  }

  // Integridad: guion en la cuarta posición (índice 3)
  if (codigo.length < 4 || codigo[3] !== '-') {
    throw new Error('El código del pedido debe contener un guion (-) en la cuarta posición.');
  }

  // Integridad: no se permiten códigos duplicados
  const duplicado = pedidosExistentes.some(
    (p) => (p.codigo ?? '').toUpperCase() === codigo
  );
  if (duplicado) {
    throw new Error(`El código "${codigo}" ya está registrado.`);
  }

  // Cálculo del total
  const base = cantidad * precioUnitario;
  const descuentoCantidad = cantidad > 10 ? base * 0.1 : 0;
  let total = base - descuentoCantidad;

  const empiezaConVocal = /^[aeiouáéíóú]/i.test(categoria);
  if (empiezaConVocal) {
    total -= 15;
  }

  total = Math.max(0, Number(total.toFixed(2)));

  // Código de despacho: 3 primeros caracteres + longitud cliente (sin espacios inicio/fin) + último dígito cantidad
  const prefijoCodigo = codigo.slice(0, 3);
  const longitudCliente = cliente.trim().length;
  const ultimoDigitoCantidad = String(Math.abs(cantidad)).slice(-1);
  const codigoDespacho = `${prefijoCodigo}${longitudCliente}${ultimoDigitoCantidad}`;

  return {
    codigo,
    cliente: cliente.trim(),
    categoria,
    cantidad,
    precioUnitario: Number(precioUnitario.toFixed(2)),
    total,
    codigoDespacho,
  };
}

function App() {
  const [pedidos, setPedidos] = useState([]);
  const [formData, setFormData] = useState({
    codigo: '',
    cliente: '',
    categoria: '',
    cantidad: '',
    precioUnitario: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const cargarPedidos = async () => {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error('Error al obtener pedidos');
      const data = await res.json();
      setPedidos(Array.isArray(data) ? data : []);
    } catch {
      // Si no hay servidor levantado, mantiene el estado actual sin romper la UI
    }
  };

  useEffect(() => {
    cargarPedidos();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const pedidoCalculado = procesarPedidoService(formData, pedidos);

      let pedidoGuardado = pedidoCalculado;
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pedidoCalculado),
        });
        if (res.ok) {
          pedidoGuardado = await res.json();
        }
      } catch {
        // Fallback local si el backend no está en ejecución
      }

      setPedidos((prev) => [...prev, pedidoGuardado]);
      setFormData({
        codigo: '',
        cliente: '',
        categoria: '',
        cantidad: '',
        precioUnitario: '',
      });
      setSuccessMsg(
        `Pedido ${pedidoGuardado.codigo} registrado. Despacho: ${pedidoGuardado.codigoDespacho} | Total: USD ${Number(pedidoGuardado.total).toFixed(2)}`
      );
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo registrar el pedido.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <h1>Gestor de pedidos</h1>

      <div className="Formulario">
        <form onSubmit={handleSubmit} className="pedido-form">
          <div className="campo">
            <label htmlFor="codigo">Código del pedido</label>
            <input
              id="codigo"
              name="codigo"
              type="text"
              placeholder="Ej. PED-123"
              value={formData.codigo}
              onChange={handleChange}
              required
            />
          </div>

          <div className="campo">
            <label htmlFor="cliente">Nombre del cliente</label>
            <input
              id="cliente"
              name="cliente"
              type="text"
              placeholder="Ej. Ana Perez"
              value={formData.cliente}
              onChange={handleChange}
              required
            />
          </div>

          <div className="campo">
            <label htmlFor="categoria">Categoría</label>
            <input
              id="categoria"
              name="categoria"
              type="text"
              placeholder="Ej. Alimentos"
              value={formData.categoria}
              onChange={handleChange}
              required
            />
          </div>

          <div className="campo">
            <label htmlFor="cantidad">Cantidad</label>
            <input
              id="cantidad"
              name="cantidad"
              type="number"
              min="1"
              step="1"
              placeholder="Ej. 12"
              value={formData.cantidad}
              onChange={handleChange}
              required
            />
          </div>

          <div className="campo">
            <label htmlFor="precioUnitario">Precio unitario (USD)</label>
            <input
              id="precioUnitario"
              name="precioUnitario"
              type="number"
              min="0"
              step="0.01"
              placeholder="Ej. 50"
              value={formData.precioUnitario}
              onChange={handleChange}
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Guardando...' : 'Registrar pedido'}
          </button>
        </form>

        {errorMsg && <p className="mensaje-error">{errorMsg}</p>}
        {successMsg && <p className="mensaje-exito">{successMsg}</p>}
      </div>

      <section className="listado-pedidos">
        <h2>Pedidos registrados</h2>

        {pedidos.length === 0 ? (
          <p>No hay pedidos registrados aún.</p>
        ) : (
          <div className="tarjetas-grid">
            {pedidos.map((pedido, idx) => {
              const totalNum = Number(pedido.total);
              const esAltoValor = totalNum > 500;

              return (
                <article
                  key={`${pedido.codigo}-${idx}`}
                  className={`tarjeta-pedido ${esAltoValor ? 'pedido-alerta' : ''}`}
                >
                  <div className="tarjeta-header">
                    <strong>{pedido.codigo}</strong>
                    <span>Despacho: {pedido.codigoDespacho}</span>
                  </div>

                  <p><strong>Cliente:</strong> {pedido.cliente}</p>
                  <p><strong>Categoría:</strong> {pedido.categoria}</p>
                  <p>
                    <strong>Cantidad:</strong> {pedido.cantidad} × USD{' '}
                    {Number(pedido.precioUnitario).toFixed(2)}
                  </p>
                  <p className="total-pedido">
                    <strong>Total:</strong> USD {totalNum.toFixed(2)}
                  </p>

                  {esAltoValor && (
                    <div className="alerta-monto" role="alert">
                      <span aria-hidden="true">⚠️</span>
                      <span>Advertencia: El total supera los USD 500.</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default App;