import { DealsList } from '@/components/features/koolspace/Deals';

/** After Sales → Installation: KoolSpace deals delivered and waiting for their freezer to be installed. */
export default function AfterSalesInstallation() {
	return <DealsList basePath="/aftersales/installation" sheetTab stage="installation" title="Installation" subtitle="KoolSpace deals delivered and waiting for their freezer to be installed. Write the installation notes and confirm it; it then goes to freezer registration." />;
}
