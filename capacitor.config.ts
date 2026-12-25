import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
	appId: 'com.miguelinsfran.migarina',
	appName: 'Migarina',
	webDir: 'build',
	// El color de fondo evita el fogonazo blanco entre el arranque y el primer
	// pintado de la web, que sobre una base crema se nota.
	backgroundColor: '#fbf6ee',
	plugins: {
		LocalNotifications: {
			smallIcon: 'ic_stat_miga',
			iconColor: '#2f5d7c'
		}
	}
};

export default config;
