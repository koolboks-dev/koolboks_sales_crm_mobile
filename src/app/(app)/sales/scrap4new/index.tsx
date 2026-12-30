import { Redirect } from 'expo-router';

/** /sales/scrap4new opens the evaluations (web: redirect to /sales/scrap4new/evaluations). */
export default function Scrap4NewIndex() {
	return <Redirect href="/sales/scrap4new/evaluations" />;
}
