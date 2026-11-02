import { Redirect } from 'expo-router';
import { selectSessionStatus } from '../store/sessionSlice';
import { useAppSelector } from '../store/store';

export default function Index() {
  const status = useAppSelector(selectSessionStatus);
  return <Redirect href={status === 'signedIn' ? '/home' : '/auth/login'} />;
}
