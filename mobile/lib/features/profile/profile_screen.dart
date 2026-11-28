import 'package:material_ui/material_ui.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  String name = 'Shopkeeper';
  @override
  void initState() {
    super.initState();
    tokenStorage.read(key: 'auth_user').then((value) {
      if (mounted && value != null) setState(() => name = value);
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Profile')),
    body: ListView(
      padding: const EdgeInsets.all(18),
      children: [
        CircleAvatar(
          radius: 38,
          backgroundColor: const Color(0xffe8f2ea),
          child: const Icon(Icons.person, color: Color(0xff174c38), size: 40),
        ),
        const SizedBox(height: 12),
        Center(
          child: Text(
            name,
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
          ),
        ),
        const SizedBox(height: 22),
        const Card(
          color: Colors.white,
          elevation: 0,
          child: ListTile(
            leading: Icon(Icons.storefront_outlined, color: Color(0xff174c38)),
            title: Text('SajhaSupply shopkeeper account'),
            subtitle: Text('Profile details are managed by your account'),
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: () async {
            await const FlutterSecureStorage().deleteAll();
            if (context.mounted) context.go('/login');
          },
          icon: const Icon(Icons.logout),
          label: const Text('Sign out'),
        ),
      ],
    ),
  );
}
