import FormsPage from '@/components/features/forms/FormsPage';

/** Sales' forms (each department has its own). */
export default function SalesForms() {
	return <FormsPage department="SALES" basePath="/sales/forms" />;
}
