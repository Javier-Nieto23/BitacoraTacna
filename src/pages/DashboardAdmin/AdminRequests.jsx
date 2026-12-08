import { BarChart, LineChart, ProgressChart } from './charts';

// Datos de ejemplo (reemplazar por datos de la API cuando estén disponibles)
const requestFrequencyData = [
    { label: 'Lun', value: 12 },
    { label: 'Mar', value: 18 },
    { label: 'Mie', value: 15 },
    { label: 'Jue', value: 21 },
    { label: 'Vie', value: 24 },
    { label: 'Sáb', value: 10 },
];

const usageFrequencyData = [
    { label: 'Ene', value: 35 },
    { label: 'Feb', value: 42 },
    { label: 'Mar', value: 39 },
    { label: 'Abr', value: 52 },
    { label: 'May', value: 61 },
    { label: 'Jun', value: 58 },
];

const mileageData = [
    { label: 'T1', value: 110 },
    { label: 'T2', value: 140 },
    { label: 'T3', value: 130 },
    { label: 'T4', value: 165 },
    { label: 'T5', value: 180 },
    { label: 'T6', value: 155 },
];

const vehicleUsageData = [
    { label: 'Corolla', value: 86 },
    { label: 'Hilux', value: 72 },
    { label: 'Focus', value: 58 },
    { label: 'Civic', value: 49 },
];

// PANTALLA 1: Dashboard (gráficas)
export default function AdminOverview() {
    return (
        <div className="analytics-grid">
            <div className="analytics-card">
                <div className="analytics-header">
                    <h3>Solicitudes por día</h3>
                    <span>Semana</span>
                </div>
                <BarChart data={requestFrequencyData} color="#4f46e5" />
            </div>

            <div className="analytics-card">
                <div className="analytics-header">
                    <h3>Frecuencia de uso</h3>
                    <span>Mensual</span>
                </div>
                <LineChart data={usageFrequencyData} color="#22c55e" />
            </div>

            <div className="analytics-card">
                <div className="analytics-header">
                    <h3>Kilometraje promedio</h3>
                    <span>kms / turno</span>
                </div>
                <BarChart data={mileageData} color="#f59e0b" />
            </div>

            <div className="analytics-card">
                <div className="analytics-header">
                    <h3>Uso por vehículo</h3>
                    <span>Ranking</span>
                </div>
                <ProgressChart data={vehicleUsageData} color="#ef4444" />
            </div>
        </div>
    );
}