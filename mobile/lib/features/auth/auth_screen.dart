import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app.dart';
import '../../core/api.dart';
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
      village = TextEditingController();
  bool loading = false;
  @override
  void dispose() {
    name.dispose();
    email.dispose();
    password.dispose();
    phone.dispose();
    village.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (!form.currentState!.validate()) return;
    setState(() => loading = true);
    try {
      await ref
          .read(authRepositoryProvider)
          .submit(
            email: email.text.trim(),
            password: password.text,
            name: widget.register ? name.text.trim() : null,
            phone: phone.text.trim(),
            village: village.text.trim(),
          );
      if (mounted) context.go('/home');
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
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
                  const SizedBox(height: 28),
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
                        ? 'Join your village’s collective procurement network'
                        : 'Sign in to your collective procurement account',
                    style: const TextStyle(color: Color(0xff64746b)),
                  ),
                  const SizedBox(height: 22),
                  if (widget.register) ...[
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
                  if (widget.register) ...[
                    const SizedBox(height: 12),
                    _field(
                      'Phone (optional)',
                      phone,
                      type: TextInputType.phone,
                      required: false,
                    ),
                    const SizedBox(height: 12),
                    _field('Village (optional)', village, required: false),
                  ],
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: loading ? null : submit,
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
                        : Text(widget.register ? 'Create account' : 'Sign in'),
                  ),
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
