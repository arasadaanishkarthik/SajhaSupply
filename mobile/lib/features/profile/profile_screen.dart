import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../auth/auth_repository.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});
  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  bool saving = false;

  Future<void> _editProfile() async {
    final user = ref.read(currentUserProvider);
    final nameCtrl = TextEditingController(text: user?.name ?? '');
    final phoneCtrl = TextEditingController(text: user?.phone ?? '');
    final villageCtrl = TextEditingController(text: user?.village ?? '');

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit profile'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Full name'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: phoneCtrl,
              decoration: const InputDecoration(labelText: 'Phone'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: villageCtrl,
              decoration: const InputDecoration(labelText: 'Village / Hub'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Save'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;
    setState(() => saving = true);
    try {
      final updated = await ref.read(authRepositoryProvider).updateProfile({
        'name': nameCtrl.text.trim(),
        'phone': phoneCtrl.text.trim(),
        'village': villageCtrl.text.trim(),
      });
      ref.read(currentUserProvider.notifier).state = updated;
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Profile updated')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    final name = user?.name ?? 'SajhaSupply Member';
    final role = user?.role ?? 'shopkeeper';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(
            onPressed: saving ? null : _editProfile,
            icon: const Icon(Icons.edit_outlined),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          CircleAvatar(
            radius: 38,
            backgroundColor: const Color(0xffe8f2ea),
            child: Text(
              user?.avatar ?? 'SS',
              style: const TextStyle(
                color: Color(0xff174c38),
                fontWeight: FontWeight.w800,
                fontSize: 22,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Center(
            child: Text(
              name,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
          ),
          Center(
            child: Text(
              '${role.toUpperCase()}${user?.isDemo == true ? ' · DEMO' : ''}',
              style: const TextStyle(
                color: Color(0xff64746b),
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 20),
          Card(
            color: Colors.white,
            elevation: 0,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(
                    Icons.email_outlined,
                    color: Color(0xff174c38),
                  ),
                  title: Text(user?.email ?? 'Account email'),
                  subtitle: Text(
                    user?.isEmailVerified == true
                        ? 'Email verified'
                        : 'Email unverified',
                  ),
                ),
                ListTile(
                  leading: const Icon(
                    Icons.location_on_outlined,
                    color: Color(0xff174c38),
                  ),
                  title: Text(
                    user?.village.isNotEmpty == true
                        ? user!.village
                        : 'Not set',
                  ),
                  subtitle: const Text('Village / Hub'),
                ),
                ListTile(
                  leading: const Icon(
                    Icons.verified_user_outlined,
                    color: Color(0xff174c38),
                  ),
                  title: Text(
                    'Account status: ${user?.verificationStatus ?? 'verified'}',
                  ),
                  subtitle: Text(
                    user?.phone.isNotEmpty == true ? user!.phone : 'No phone',
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          OutlinedButton.icon(
            onPressed: () async {
              await ref.read(authRepositoryProvider).logout();
              ref.read(currentUserProvider.notifier).state = null;
              if (context.mounted) context.go('/login');
            },
            icon: const Icon(Icons.logout),
            label: const Text('Sign out'),
          ),
        ],
      ),
    );
  }
}
