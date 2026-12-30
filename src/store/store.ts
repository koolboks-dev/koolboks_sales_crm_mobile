import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import authReducer from './slices/authSlice';
import privilegeReducer from './slices/privilegeSlice';
import { baseApi } from './services/baseApi';

export const store = configureStore({
	reducer: {
		auth: authReducer,
		privilege: privilegeReducer,
		[baseApi.reducerPath]: baseApi.reducer,
	},
	middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }).concat(baseApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
