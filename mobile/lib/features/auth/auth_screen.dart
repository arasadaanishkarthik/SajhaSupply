import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/services/supabase_service.dart';
import 'auth_repository.dart';

class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key, this.register = false});
  final bool register;
  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController(),
      email = TextEditingController(),
      password = TextEditingController(),
      phone = TextEditingController(),
      village = TextEditingController(),
      business = TextEditingController();
  String selectedRole = 'shopkeeper';
  bool loading = false;
  bool googleLoading = false;
  StreamSubscription<AuthState>? _authSub;

  @override
  void initState() {
    super.initState();
    final client = SupabaseService.clientOrNull;
    if (client != null) {
      _authSub = client.auth.onAuthStateChange.listen((data) async {
        if (!mounted) return;
        if (data.event == AuthChangeEvent.passwordRecovery) {
          _showNewPasswordDialog();
          return;
        }
        if (data.event == AuthChangeEvent.signedIn && data.session != null) {
          try {
            final user = await ref
                .read(authRepositoryProvider)
                .syncProfile(accessToken: data.session!.accessToken);
            if (!mounted) return;
            ref.read(currentUserProvider.notifier).state = user;
            context.go(_routeForRole(user.role));
          } catch (e) {
            if (mounted) {
              ScaffoldMessenger.of(context)
                  .showSnackBar(SnackBar(content: Text(apiMessage(e))));
            }
          }
        }
      });
    }
  }

  @override
  void dispose() {
    _authSub?.cancel();
    name.dispose();
    email.dispose();
    password.dispose();
    phone.dispose();
    village.dispose();
    business.dispose();
    super.dispose();
  }

  String _routeForRole(String role) => switch (role) {
    'supplier' => '/supplier',
    'delivery' => '/delivery',
    'admin' => '/admin',
    _ => '/shopkeeper',
  };

  Future<void> submit() async {
    if (!form.currentState!.validate()) return;
    setState(() => loading = true);
    try {
      final repo = ref.read(authRepositoryProvider);
      await repo.submit(
        email: email.text.trim(),
        password: password.text,
        name: widget.register ? name.text.trim() : null,
        phone: phone.text.trim(),
        village: village.text.trim(),
        role: selectedRole,
        shopName: selectedRole == 'shopkeeper' ? business.text.trim() : null,
        company: selectedRole == 'supplier' ? business.text.trim() : null,
        vehicleType: selectedRole == 'delivery' ? business.text.trim() : null,
      );
      AppUser? user;
      try {
        user = await repo.cachedUser();
      } catch (_) {}
      user ??= AppUser(
        id: '',
        name: name.text.trim(),
        email: email.text.trim(),
        role: selectedRole,
      );
      ref.read(currentUserProvider.notifier).state = user;
      if (mounted) context.go(_routeForRole(user.role));
    } on AuthException catch (e) {
      if (mounted) {
        if (e.message == 'EMAIL_CONFIRMATION_REQUIRED') {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Verification email sent! Confirm your email, then sign in.',
              ),
            ),
          );
          context.go('/login');
        } else {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(e.message)));
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _handleGoogleSignIn() async {
    setState(() => googleLoading = true);
    try {
      await ref
          .read(authRepositoryProvider)
          .signInWithGoogle(role: selectedRole);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => googleLoading = false);
    }
  }

  Future<void> _handleLocalDemo(String role) async {
    final user = await ref
        .read(authRepositoryProvider)
        .localDemoBackupLogin(role);
    ref.read(currentUserProvider.notifier).state = user;
    if (mounted) context.go(_routeForRole(user.role));
  }

  Future<void> _showForgotPasswordDialog() async {
    final resetEmail = TextEditingController(text: email.text.trim());
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reset password'),
        content: TextField(
          controller: resetEmail,
          decoration: const InputDecoration(
            labelText: 'Registered email address',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () async {
              try {
                await ref
                    .read(authRepositoryProvider)
                    .forgotPassword(resetEmail.text.trim());
                if (ctx.mounted) Navigator.of(ctx).pop();
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Supabase recovery link sent to your email.',
                      ),
                    ),
                  );
                }
              } catch (e) {
                if (mounted) {
                  ScaffoldMessenger.of(context)
                      .showSnackBar(SnackBar(content: Text(apiMessage(e))));
                }
              }
            },
            child: const Text('Send link'),
          ),
        ],
      ),
    );
  }

  Future<void> _showNewPasswordDialog() async {
    final newPwCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Set new password'),
        content: TextField(
          controller: newPwCtrl,
          obscureText: true,
          decoration: const InputDecoration(
            labelText: 'New password (min 8 chars)',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () async {
              try {
                await ref
                    .read(authRepositoryProvider)
                    .updatePassword(newPwCtrl.text);
                if (ctx.mounted) Navigator.of(ctx).pop();
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Password updated! You can sign in now.'),
                    ),
                  );
                }
              } catch (e) {
                if (mounted) {
                  ScaffoldMessenger.of(context)
                      .showSnackBar(SnackBar(content: Text(apiMessage(e))));
                }
              }
            },
            child: const Text('Update'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final demoAsync = widget.register
        ? const AsyncData(<DemoAccount>[])
        : ref.watch(demoAccountsProvider);

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 52,
                        height: 52,
                        decoration: BoxDecoration(
                          color: forest,
                          borderRadius: BorderRadius.circular(17),
                        ),
                        child: const Icon(Icons.eco, color: Colors.white),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Center(
                      child: Text(
                        'SajhaSupply',
                        style: TextStyle(
                          fontSize: 25,
                          fontWeight: FontWeight.w800,
                          color: Color(0xff17251f),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    Text(
                      widget.register ? 'Create your account' : 'Welcome back',
                      style: const TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                        color: Color(0xff17251f),
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      widget.register
                          ? 'Register via Supabase Auth for your village network'
                          : 'Sign in via Supabase Auth to your procurement account',
                      style: const TextStyle(color: Color(0xff64746b)),
                    ),
                    const SizedBox(height: 20),
                    if (widget.register) ...[
                      DropdownButtonFormField<String>(
                        initialValue: selectedRole,
                        decoration: InputDecoration(
                          labelText: 'Account role',
                          filled: true,
                          fillColor: Colors.white,
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        items: const [
                          DropdownMenuItem(
                            value: 'shopkeeper',
                            child: Text('Shopkeeper'),
                          ),
                          DropdownMenuItem(
                            value: 'supplier',
                            child: Text('Supplier'),
                          ),
                          DropdownMenuItem(
                            value: 'delivery',
                            child: Text('Delivery Partner'),
                          ),
                        ],
                        onChanged: (val) {
                          if (val != null) setState(() => selectedRole = val);
                        },
                      ),
                      const SizedBox(height: 12),
                      _field('Full name', name),
                      const SizedBox(height: 12),
                    ],
                    _field(
                      'Email address',
                      email,
                      type: TextInputType.emailAddress,
                    ),
                    const SizedBox(height: 12),
                    _field('Password', password, secret: true),
                    if (!widget.register)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton(
                          onPressed: _showForgotPasswordDialog,
                          child: const Text('Forgot password?'),
                        ),
                      ),
                    if (widget.register) ...[
                      const SizedBox(height: 12),
                      _field(
                        'Phone (optional)',
                        phone,
                        type: TextInputType.phone,
                        required: false,
                      ),
                      const SizedBox(height: 12),
                      _field(
                        'Village / Hub (optional)',
                        village,
                        required: false,
                      ),
                      const SizedBox(height: 12),
                      _field(
                        selectedRole == 'supplier'
                            ? 'Company name (optional)'
                            : selectedRole == 'delivery'
                            ? 'Vehicle type (optional)'
                            : 'Shop name (optional)',
                        business,
                        required: false,
                      ),
                    ],
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: (loading || googleLoading) ? null : submit,
                      style: FilledButton.styleFrom(
                        backgroundColor: forest,
                        padding: const EdgeInsets.symmetric(vertical: 15),
                      ),
                      child: loading
                          ? const SizedBox.square(
                              dimension: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(
                              widget.register ? 'Create account' : 'Sign in',
                            ),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: (loading || googleLoading)
                          ? null
                          : _handleGoogleSignIn,
                      icon: const Icon(Icons.login),
                      label: Text(
                        googleLoading
                            ? 'Opening Google Sign-In...'
                            : 'Continue with Google',
                      ),
                    ),
                    if (!widget.register) ...[
                      const SizedBox(height: 20),
                      const Divider(),
                      const SizedBox(height: 8),
                      const Text(
                        'LOCAL DEMO MODE (OFFLINE BACKUP)',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                          color: Color(0xff64746b),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        alignment: WrapAlignment.center,
                        children: [
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('shopkeeper'),
                            child: const Text('🏪 Shopkeeper'),
                          ),
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('supplier'),
                            child: const Text('🏭 Supplier'),
                          ),
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('delivery'),
                            child: const Text('🚛 Delivery'),
                          ),
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('admin'),
                            child: const Text('⚙️ Admin'),
                          ),
                        ],
                      ),
                      demoAsync.when(
                        loading: () => const SizedBox.shrink(),
                        error: (_, __) => const SizedBox.shrink(),
                        data: (accounts) {
                          if (accounts.isEmpty) return const SizedBox.shrink();
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              const SizedBox(height: 14),
                              const Text(
                                'SUPABASE DEMO ACCOUNTS (REAL AUTH)',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.8,
                                  color: Color(0xff174c38),
                                ),
                              ),
                              const SizedBox(height: 6),
                              ...accounts.map(
                                (acc) => TextButton(
                                  onPressed: () {
                                    email.text = acc.email;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text(
                                          'Filled ${acc.email}. Enter your Supabase demo password.',
                                        ),
                                      ),
                                    );
                                  },
                                  child: Text('${acc.icon} ${acc.label}'),
                                ),
                              ),
                            ],
                          );
                        },
                      ),
                    ],
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: () =>
                          context.go(widget.register ? '/login' : '/register'),
                      child: Text(
                        widget.register
                            ? 'Already have an account? Sign in'
                            : 'New to SajhaSupply? Create account',
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _field(
    String label,
    TextEditingController controller, {
    TextInputType? type,
    bool secret = false,
    bool required = true,
  }) => TextFormField(
    controller: controller,
    keyboardType: type,
    obscureText: secret,
    decoration: InputDecoration(
      labelText: label,
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
    ),
    validator: (value) => required && (value == null || value.trim().isEmpty)
        ? 'Required'
        : (secret && widget.register && (value?.length ?? 0) < 8
              ? 'Use at least 8 characters'
              : null),
  );
}
