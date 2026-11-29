import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/providers/locale_provider.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import 'auth_repository.dart';

class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key, this.register = false});
  final bool register;

  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifier = TextEditingController();
  final _username = TextEditingController();
  final _password = TextEditingController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _village = TextEditingController();
  final _business = TextEditingController();

  String _selectedRole = 'shopkeeper';
  bool _loading = false;
  bool _googleLoading = false;

  Timer? _usernameTimer;
  bool _checkingUsername = false;
  bool? _usernameAvailable;
  String? _usernameHint;

  @override
  void dispose() {
    _usernameTimer?.cancel();
    _identifier.dispose();
    _username.dispose();
    _password.dispose();
    _name.dispose();
    _phone.dispose();
    _village.dispose();
    _business.dispose();
    super.dispose();
  }

  void _onUsernameChanged(String raw) {
    _usernameTimer?.cancel();
    final clean = raw.trim().toLowerCase();
    if (clean.isEmpty) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = null;
        _usernameHint = null;
      });
      return;
    }
    if (!RegExp(r'^[a-z0-9_]{3,24}$').hasMatch(clean)) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = false;
        _usernameHint = '3–24 chars: a-z, 0-9, _';
      });
      return;
    }
    setState(() => _checkingUsername = true);
    _usernameTimer = Timer(const Duration(milliseconds: 350), () async {
      try {
        final data = await ref
            .read(authRepositoryProvider)
            .checkUsernameAvailability(clean);
        if (!mounted) return;
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = data['available'] == true;
          _usernameHint = data['available'] == true
              ? 'Available'
              : 'Already taken';
        });
      } catch (_) {
        if (!mounted) return;
        setState(() => _checkingUsername = false);
      }
    });
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (widget.register && _usernameAvailable == false) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please choose a different username.')),
      );
      return;
    }

    setState(() => _loading = true);
    try {
      final repo = ref.read(authRepositoryProvider);
      final lang = ref.read(localeProvider).languageCode;
      final user = await repo.submit(
        email: _identifier.text.trim(),
        password: _password.text,
        name: widget.register ? _name.text.trim() : null,
        username: widget.register && _username.text.trim().isNotEmpty
            ? _username.text.trim().toLowerCase()
            : null,
        phone: _phone.text.trim(),
        village: _village.text.trim(),
        role: _selectedRole,
        shopName: _selectedRole == 'shopkeeper' ? _business.text.trim() : null,
        company: _selectedRole == 'supplier' ? _business.text.trim() : null,
        preferredLanguage: lang,
      );
      if (user != null) {
        if (['en', 'te', 'hi'].contains(user.preferredLanguage)) {
          await ref
              .read(localeProvider.notifier)
              .setLocale(user.preferredLanguage, syncBackend: false);
        }
        ref.read(currentUserProvider.notifier).state = user;
        if (mounted) context.go(routeForUser(user));
      }
    } on AuthException catch (e) {
      if (!mounted) return;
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
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleGoogleSignIn() async {
    setState(() => _googleLoading = true);
    try {
      await ref.read(authRepositoryProvider).signInWithGoogle();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _googleLoading = false);
    }
  }

  Future<void> _handleLocalDemo(String role) async {
    final user = await ref
        .read(authRepositoryProvider)
        .localDemoBackupLogin(role);
    ref.read(currentUserProvider.notifier).state = user;
    if (mounted) context.go(routeForUser(user));
  }

  Future<void> _showForgotPasswordDialog() async {
    final resetEmail = TextEditingController(
      text: _identifier.text.contains('@') ? _identifier.text.trim() : '',
    );
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reset password'),
        content: TextField(
          controller: resetEmail,
          keyboardType: TextInputType.emailAddress,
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
    resetEmail.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final demoAsync = widget.register
        ? const AsyncData(<DemoAccount>[])
        : ref.watch(demoAccountsProvider);

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 18),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: const [LanguagePickerButton()],
                    ),
                    const SizedBox(height: 6),
                    Center(
                      child: Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          color: SajhaColors.forest,
                          borderRadius: BorderRadius.circular(18),
                          boxShadow: [
                            BoxShadow(
                              color: SajhaColors.forest.withValues(alpha: 0.25),
                              blurRadius: 16,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.eco_rounded,
                          color: Colors.white,
                          size: 28,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Center(
                      child: Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(
                              text: 'Sajha',
                              style: TextStyle(fontWeight: FontWeight.w800),
                            ),
                            TextSpan(
                              text: 'Supply',
                              style: TextStyle(
                                color: SajhaColors.forest,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                        style: TextStyle(fontSize: 26, color: SajhaColors.ink),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      widget.register ? l10n.register : l10n.login,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: SajhaColors.ink,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.register
                          ? 'Register for village collective wholesale procurement'
                          : 'Sign in with email or username to your account',
                      style: const TextStyle(color: SajhaColors.muted),
                    ),
                    const SizedBox(height: 18),
                    if (widget.register) ...[
                      DropdownButtonFormField<String>(
                        initialValue: _selectedRole,
                        decoration: const InputDecoration(
                          labelText: 'Account Role',
                        ),
                        items: [
                          DropdownMenuItem(
                            value: 'shopkeeper',
                            child: Text(l10n.roleShopkeeper),
                          ),
                          DropdownMenuItem(
                            value: 'supplier',
                            child: Text(l10n.roleSupplier),
                          ),
                        ],
                        onChanged: (val) {
                          if (val != null) setState(() => _selectedRole = val);
                        },
                      ),
                      const SizedBox(height: 12),
                      _field(l10n.fullName, _name),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _username,
                        onChanged: _onUsernameChanged,
                        decoration: InputDecoration(
                          labelText: '${l10n.username} (Optional)',
                          helperText: _checkingUsername
                              ? 'Checking...'
                              : _usernameHint,
                          helperStyle: TextStyle(
                            color: _usernameAvailable == true
                                ? SajhaColors.forest
                                : _usernameAvailable == false
                                ? SajhaColors.danger
                                : SajhaColors.muted,
                          ),
                          suffixIcon: _usernameAvailable == null
                              ? null
                              : Icon(
                                  _usernameAvailable!
                                      ? Icons.check_circle_rounded
                                      : Icons.cancel_rounded,
                                  color: _usernameAvailable!
                                      ? SajhaColors.forest
                                      : SajhaColors.danger,
                                ),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    _field(
                      widget.register
                          ? l10n.emailAddress
                          : l10n.emailOrUsername,
                      _identifier,
                      type: widget.register
                          ? TextInputType.emailAddress
                          : TextInputType.text,
                    ),
                    const SizedBox(height: 12),
                    _field(l10n.password, _password, secret: true),
                    if (!widget.register)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton(
                          onPressed: _showForgotPasswordDialog,
                          child: Text(l10n.forgotPassword),
                        ),
                      ),
                    if (widget.register) ...[
                      const SizedBox(height: 12),
                      _field(
                        '${l10n.mobileNumber} (Optional)',
                        _phone,
                        type: TextInputType.phone,
                        required: false,
                      ),
                      const SizedBox(height: 12),
                      _field(
                        '${l10n.villageOrCity} (Optional)',
                        _village,
                        required: false,
                      ),
                      const SizedBox(height: 12),
                      _field(
                        _selectedRole == 'supplier'
                            ? '${l10n.companyName} (Optional)'
                            : '${l10n.shopName} (Optional)',
                        _business,
                        required: false,
                      ),
                    ],
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: (_loading || _googleLoading) ? null : _submit,
                      child: _loading
                          ? const SizedBox.square(
                              dimension: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(widget.register ? l10n.register : l10n.login),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: (_loading || _googleLoading)
                          ? null
                          : _handleGoogleSignIn,
                      icon: const Icon(Icons.login_rounded),
                      label: Text(
                        _googleLoading ? l10n.loading : l10n.continueWithGoogle,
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
                          color: SajhaColors.muted,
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
                            child: Text('🏪 ${l10n.roleShopkeeper}'),
                          ),
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('supplier'),
                            child: Text('🏭 ${l10n.roleSupplier}'),
                          ),
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('delivery'),
                            child: Text('🚛 ${l10n.roleDelivery}'),
                          ),
                          OutlinedButton(
                            onPressed: () => _handleLocalDemo('admin'),
                            child: Text('⚙️ ${l10n.roleAdmin}'),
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
                                  color: SajhaColors.forest,
                                ),
                              ),
                              const SizedBox(height: 6),
                              ...accounts.map(
                                (acc) => TextButton(
                                  onPressed: () {
                                    _identifier.text = acc.email;
                                    if (acc.password.isNotEmpty) {
                                      _password.text = acc.password;
                                    }
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text(
                                          'Selected ${acc.email}. Ready to sign in.',
                                        ),
                                      ),
                                    );
                                  },
                                  child: Text(
                                    '${acc.displayIcon} ${acc.displayLabel}',
                                  ),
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
                            ? 'Already have an account? ${l10n.login}'
                            : 'New to SajhaSupply? ${l10n.register}',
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
    decoration: InputDecoration(labelText: label),
    validator: (value) => required && (value == null || value.trim().isEmpty)
        ? 'Required'
        : (secret && widget.register && (value?.length ?? 0) < 8
              ? 'Use at least 8 characters'
              : null),
  );
}
