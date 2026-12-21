import { homeApi } from '../../../home-api.mjs';
export const onRequest = ({request,env}) => homeApi(request,env);
