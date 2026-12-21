import { redirect } from 'next/navigation';

export default function PAAdminRedirectPage() {
  redirect('/pa/trading/accounts');
}
