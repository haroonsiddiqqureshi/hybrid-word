
import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function Layout() {
	return (
		<Tabs
			screenOptions={({ route }) => ({
				headerShown: false,
				tabBarActiveTintColor: '#25a46a',
				tabBarInactiveTintColor: '#6b7280',
				tabBarShowLabel: true,
				tabBarLabelStyle: { fontSize: 12, marginBottom: 4 },
				tabBarStyle: {
					backgroundColor: '#ffffff',
					height: 64,
					paddingBottom: 8,
					paddingTop: 6,
					borderTopWidth: 0,
					shadowColor: '#000',
					shadowOpacity: 0.06,
					shadowOffset: { width: 0, height: -2 },
					elevation: 6,
				},
				tabBarIcon: ({ color, size, focused }) => {
					let name = 'ellipse';
					if (route.name === 'main') name = focused ? 'home' : 'home-outline';
					if (route.name === 'class') name = focused ? 'list' : 'list-outline';
					if (route.name === 'profile') name = focused ? 'person' : 'person-outline';
					return <Ionicons name={name} size={22} color={color} />;
				},
			})}
		>
			<Tabs.Screen name="main" options={{ title: 'Home' }} />
			<Tabs.Screen name="class" options={{ title: 'Class' }} />
			<Tabs.Screen name="profile" options={{ title: 'Profile' }} />
		</Tabs>
	);
}
