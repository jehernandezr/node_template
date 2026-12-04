import 'package:contracts/contracts.dart';
import 'package:test/test.dart';

const _sessionId = '0193f1c2-0000-7000-8000-000000000000';

List<(String?, String)> _pairs(List<FieldError> errors) => [
  for (final e in errors) (e.field, e.code),
];

void main() {
  group('generated types', () {
    test('SignInResponse round-trips through JSON with enums and dates', () {
      final json = <String, dynamic>{
        'status': 'mfa_required',
        'mfa': {
          'mfaToken': 'token',
          'methods': ['device_otp', 'email_otp'],
        },
      };
      final response = SignInResponse.fromJson(json);
      expect(response.status, SignInStatus.mfaRequired);
      expect(response.mfa?.methods, [MfaFactor.deviceOtp, MfaFactor.emailOtp]);
      expect(response.tokens, isNull);
      expect(response.toJson(), json);
      expect(SignInResponse.fromJson(response.toJson()), response);
      expect(
        SignInResponse.fromJson(response.toJson()).hashCode,
        response.hashCode,
      );
    });

    test(
      'unknown enum values in lists are skipped for forward compatibility',
      () {
        final mfa = PendingMfa.fromJson({
          'mfaToken': 't',
          'methods': ['device_otp', 'retina_scan'],
        });
        expect(mfa.methods, [MfaFactor.deviceOtp]);
      },
    );

    test(
      'a required unknown enum value or a wrong type throws FormatException',
      () {
        expect(
          () => SignInResponse.fromJson({'status': 'other'}),
          throwsFormatException,
        );
        expect(() => SessionSummary.fromJson({'id': 1}), throwsFormatException);
      },
    );

    test(
      'dates are written in UTC ISO 8601 and nullable fields stay in the JSON',
      () {
        final page = SessionPage(
          items: [
            SessionSummary(
              id: _sessionId,
              deviceName: 'iPhone · Safari',
              platform: ClientPlatform.ios,
              lastSeenAt: DateTime.utc(2026, 11, 12, 10),
              current: true,
            ),
          ],
          nextCursor: null,
        );
        final json = page.toJson();
        expect(json['nextCursor'], isNull);
        expect(json.containsKey('nextCursor'), isTrue);
        expect(
          (json['items'] as List).single['lastSeenAt'],
          '2026-11-12T10:00:00.000Z',
        );
        expect(SessionPageSchema.validate(json), isEmpty);
      },
    );
  });

  group('generated unions', () {
    const amount = {'amountMinor': 4900, 'currency': 'USD'};

    test('an invoice line reads the variant its kind names', () {
      final plan = InvoiceLine.fromJson({
        'kind': 'plan',
        'planName': 'Team',
        'amount': amount,
      });
      final usage = InvoiceLine.fromJson({
        'kind': 'usage',
        'metric': 'api_calls',
        'quantity': 1500,
        'amount': amount,
      });

      expect(plan, isA<PlanInvoiceLine>());
      expect((plan as PlanInvoiceLine).planName, 'Team');
      expect((usage as UsageInvoiceLine).metric, UsageMetric.apiCalls);
      expect(usage.quantity, 1500);
      expect(
        InvoiceLine.fromJson({'kind': 'plan_change', 'amount': amount}),
        isA<PlanChangeInvoiceLine>(),
      );
      expect(InvoiceLine.fromJson(plan.toJson()), plan);
      expect(
        () => InvoiceLine.fromJson({'kind': 'fixed_fee', 'amount': amount}),
        throwsFormatException,
      );
    });

    test('an invoice line requires the parameters of its kind', () {
      expect(
        _pairs(InvoiceLineSchema.validate({'kind': 'plan', 'amount': amount})),
        [('planName', PlatformErrorCode.validationRequired.code)],
      );
      expect(
        _pairs(
          InvoiceLineSchema.validate({
            'kind': 'usage',
            'metric': 'api_calls',
            'amount': amount,
          }),
        ),
        [('quantity', PlatformErrorCode.validationRequired.code)],
      );
      expect(
        _pairs(
          InvoiceLineSchema.validate({'kind': 'fixed_fee', 'amount': amount}),
        ),
        [('kind', PlatformErrorCode.validationInvalidInput.code)],
      );
    });
  });

  group('generated validators', () {
    test('a valid request has no errors', () {
      const request = SignInRequest(email: 'ana@example.com', password: 'x');
      expect(request.validate(), isEmpty);
    });

    test('match the field errors the server returns', () {
      expect(
        _pairs(
          SignInRequestSchema.validate({
            'email': 'not-an-email',
            'password': '',
          }),
        ),
        [
          ('email', PlatformErrorCode.validationInvalidFormat.code),
          ('password', PlatformErrorCode.validationTooShort.code),
        ],
      );
      expect(_pairs(PageQuerySchema.validate({'limit': 500})), [
        ('limit', PlatformErrorCode.validationTooLarge.code),
      ]);
    });

    test('reject an upper-case identifier as the server does', () {
      expect(
        SwitchTenantRequestSchema.validate({'tenantId': _sessionId}),
        isEmpty,
      );
      expect(
        _pairs(
          SwitchTenantRequestSchema.validate({
            'tenantId': _sessionId.toUpperCase(),
          }),
        ),
        [('tenantId', PlatformErrorCode.validationInvalidFormat.code)],
      );
    });

    test('report missing, mistyped, unknown and enum errors', () {
      expect(
        _pairs(
          MfaVerifyRequestSchema.validate({
            'challengeId': 'not-a-uuid',
            'code': 12345678,
            'extra': true,
          }),
        ),
        [
          ('mfaToken', PlatformErrorCode.validationRequired.code),
          ('challengeId', PlatformErrorCode.validationInvalidFormat.code),
          ('code', PlatformErrorCode.validationInvalidType.code),
          ('extra', PlatformErrorCode.validationUnknownField.code),
        ],
      );
      expect(
        _pairs(
          MfaChallengeRequestSchema.validate({
            'mfaToken': 't',
            'method': 'fax',
          }),
        ),
        [('method', PlatformErrorCode.validationInvalidEnum.code)],
      );
    });

    test('use dotted paths for nested objects and array items', () {
      final errors = SessionPageSchema.validate({
        'items': [
          {
            'id': _sessionId,
            'deviceName': 'Mac',
            'platform': 'macos',
            'lastSeenAt': '2026-11-12T10:00:00Z',
            'current': false,
          },
          {
            'id': 'not-a-uuid',
            'deviceName': '',
            'platform': 'macos',
            'lastSeenAt': 'yesterday',
            'current': 'no',
          },
        ],
        'nextCursor': null,
      });
      expect(_pairs(errors), [
        ('items.1.id', PlatformErrorCode.validationInvalidFormat.code),
        ('items.1.deviceName', PlatformErrorCode.validationTooShort.code),
        ('items.1.lastSeenAt', PlatformErrorCode.validationInvalidFormat.code),
        ('items.1.current', PlatformErrorCode.validationInvalidType.code),
      ]);
    });

    test('check integers, bounds, nullability and the root type', () {
      expect(
        _pairs(
          MoneyAmountSchema.validate({'amountMinor': 1.5, 'currency': 'COP'}),
        ),
        [('amountMinor', PlatformErrorCode.validationInvalidType.code)],
      );
      expect(
        MoneyAmountSchema.validate({'amountMinor': 2.0, 'currency': 'COP'}),
        isEmpty,
      );
      expect(_pairs(RevokedSessionsSchema.validate({'revoked': -1})), [
        ('revoked', PlatformErrorCode.validationTooSmall.code),
      ]);
      expect(_pairs(SessionPageSchema.validate({'items': []})), [
        ('nextCursor', PlatformErrorCode.validationRequired.code),
      ]);
      expect(_pairs(EmptySchema.validate('x')), [
        (null, PlatformErrorCode.validationInvalidType.code),
      ]);
      expect(
        _pairs(PageQuerySchema.validate({'after': 'a+b'}, path: 'query')),
        [('query.after', PlatformErrorCode.validationInvalidFormat.code)],
      );
    });

    test('validate core problem documents too', () {
      const problem = ProblemDetails(
        type: 'about:blank',
        title: 'Not found',
        status: 404,
        code: 'PLATFORM.RESOURCE.NOT_FOUND',
      );
      expect(ProblemDetailsSchema.validate(problem.toJson()), isEmpty);
      expect(
        _pairs(
          ProblemDetailsSchema.validate({...problem.toJson(), 'status': 200}),
        ),
        [('status', PlatformErrorCode.validationTooSmall.code)],
      );
    });
  });

  group('generated routes and enums', () {
    test('describe method, path, params and declared errors', () {
      const route = IdentityRoutes.revokeSession;
      expect(route.method, HttpMethod.delete);
      expect(route.path, '/v1/me/sessions/{sessionId}');
      expect(route.pathParams, ['sessionId']);
      expect(route.requestLocation, RequestLocation.query);
      expect(route.successStatus, 204);
      expect(route.decodeResponse, isNull);
      expect(route.requiresAuth, isTrue);
      expect(IdentityRoutes.signIn.requiresAuth, isFalse);
      expect(
        IdentityRoutes.verifyMfa.errors,
        contains(IdentityErrorCode.mfaCodeExpired.code),
      );
    });

    test('carry the version, the full access and the MFA flow', () {
      expect(IdentityRoutes.listSessions.version, 1);
      expect(IdentityRoutes.listSessions.platformRoles, isEmpty);
      expect(IdentityRoutes.listSessions.mfaMaxAgeMinutes, isNull);
      expect(IdentityRoutes.listSessions.deprecated, isNull);
      expect(
        IdentityRoutes.requestMfaChallenge.path,
        '/v1/auth/mfa/challenges',
      );
      expect(IdentityRoutes.requestMfaChallenge.successStatus, 201);
      expect(IdentityRoutes.getSessionAccess.requiresAuth, isTrue);
      expect(Permission.billingWrite.wireCode, 'billing:write');
    });

    test('SessionAccess fills a session with a nullable last MFA', () {
      final access = SessionAccess.fromJson({
        'userId': _sessionId,
        'tenantId': _sessionId,
        'sessionId': _sessionId,
        'roles': <String>[],
        'permissionVersion': '1.1',
        'permissions': ['billing:write', 'future:permission'],
        'platformRoles': <String>[],
        'features': ['billing'],
        'flags': <String>[],
        'mfaVerifiedAt': null,
      });
      expect(access.permissions, [Permission.billingWrite]);
      expect(access.mfaVerifiedAt, isNull);
    });

    test('responses accept unknown enum values in lists; requests do not', () {
      final json = <String, dynamic>{
        'userId': _sessionId,
        'tenantId': _sessionId,
        'sessionId': _sessionId,
        'roles': <String>[],
        'permissionVersion': '1.1',
        'permissions': ['billing:write', 'future:permission'],
        'platformRoles': ['support', 'future_role'],
        'features': ['billing', 'future_feature'],
        'flags': ['future_flag'],
        'mfaVerifiedAt': null,
      };
      const route = IdentityRoutes.getSessionAccess;
      expect(route.validateResponse!(json), isEmpty);
      final access = route.decodeResponse!(json);
      expect(access.permissions, [Permission.billingWrite]);
      expect(access.platformRoles, [PlatformRole.support]);
      expect(access.features, [PlanFeature.billing]);
      expect(access.flags, isEmpty);
      expect(_pairs(SessionAccessSchema.validate(json)), [
        ('permissions.1', PlatformErrorCode.validationInvalidEnum.code),
        ('platformRoles.1', PlatformErrorCode.validationInvalidEnum.code),
        ('features.1', PlatformErrorCode.validationInvalidEnum.code),
        ('flags.0', PlatformErrorCode.validationInvalidEnum.code),
      ]);
    });

    test('incoming validation keeps types and single enums strict', () {
      final json = <String, dynamic>{
        'userId': _sessionId,
        'tenantId': _sessionId,
        'sessionId': _sessionId,
        'roles': <String>[],
        'permissionVersion': '1.1',
        'permissions': [42],
        'platformRoles': <String>[],
        'features': <String>[],
        'flags': <String>[],
        'mfaVerifiedAt': null,
      };
      expect(_pairs(SessionAccessSchema.validateIncoming(json)), [
        ('permissions.0', PlatformErrorCode.validationInvalidEnum.code),
      ]);
      expect(
        _pairs(
          IdentityRoutes.requestMfaChallenge.validateResponse!({
            'challengeId': _sessionId,
            'method': 'retina_scan',
            'expiresAt': '2026-11-13T10:00:00.000Z',
          }),
        ),
        [('method', PlatformErrorCode.validationInvalidEnum.code)],
      );
      expect(
        IdentityRoutes.signIn.validateResponse!({
          'status': 'mfa_required',
          'mfa': {
            'mfaToken': 't',
            'methods': ['retina_scan', 'device_otp'],
          },
        }),
        isEmpty,
      );
      expect(
        _pairs(
          IdentityRoutes.requestMfaChallenge.validateRequest({
            'mfaToken': 't',
            'method': 'retina_scan',
          }),
        ),
        [('method', PlatformErrorCode.validationInvalidEnum.code)],
      );
    });

    test('events accept unknown enum values in payload lists as well', () {
      expect(
        identical(
          IdentityEvents.sessionRevoked.validatePayload,
          SessionRevokedPayloadSchema.validateIncoming,
        ),
        isTrue,
      );
    });

    test('declare the refresh, sign-out and step-up routes', () {
      expect(IdentityRoutes.refreshSession.path, '/v1/auth/refresh');
      expect(IdentityRoutes.refreshSession.requiresAuth, isFalse);
      expect(
        IdentityRoutes.refreshSession.errors,
        containsAll([
          IdentityErrorCode.sessionReused.code,
          IdentityErrorCode.sessionExpired.code,
          IdentityErrorCode.userSuspended.code,
          IdentityErrorCode.tenantSuspended.code,
        ]),
      );
      expect(
        IdentityRoutes.refreshSession.validateRequest(<String, Object?>{}),
        isEmpty,
      );
      expect(IdentityRoutes.signOut.path, '/v1/auth/sign-out');
      expect(IdentityRoutes.signOut.decodeResponse, isNull);
      for (final route in [
        IdentityRoutes.startStepUp,
        IdentityRoutes.requestStepUpChallenge,
        IdentityRoutes.verifyStepUp,
      ]) {
        expect(route.requiresAuth, isTrue);
        expect(route.path, startsWith('/v1/me/step-up'));
        expect(route.errors, contains(IdentityErrorCode.tokenRevoked.code));
      }
      expect(
        IdentityRoutes.requestStepUpChallenge.errors,
        contains(IdentityErrorCode.mfaMethodUnavailable.code),
      );
      expect(IdentityErrorCode.mfaMethodUnavailable.httpStatus, 400);
    });

    test('events decode their payload by type', () {
      final descriptor = IdentityEvents.byType('identity.session.revoked.v1');
      expect(descriptor, same(IdentityEvents.sessionRevoked));
      expect(descriptor?.kind, MessageKind.event);
      expect(IdentityEvents.byType('identity.unknown.v1'), isNull);
      final payload = IdentityEvents.sessionRevoked.decodePayload({
        'sessionId': _sessionId,
        'roles': <String>[],
        'permissionVersion': '1.1',
        'userId': _sessionId,
        'tenantId': _sessionId,
        'reason': 'logout',
        'revokedAt': '2026-11-13T10:00:00.000Z',
      });
      expect(payload.reason, RevocationReason.logout);
    });

    test('encodeQuery sends the text the backend decodes', () {
      expect(
        encodeQuery({
          'limit': 20,
          'ratio': 2.0,
          'half': 0.5,
          'archived': false,
          'after': 'abc',
          'tags': ['a', 'b'],
          'missing': null,
        }),
        {
          'limit': ['20'],
          'ratio': ['2'],
          'half': ['0.5'],
          'archived': ['false'],
          'after': ['abc'],
          'tags': ['a', 'b'],
        },
      );
      expect(
        () => encodeQuery({
          'nested': {'a': 1},
        }),
        throwsArgumentError,
      );
    });

    test('a deprecation knows its sunset', () {
      const deprecation = RouteDeprecation(
        since: '2026-11-01',
        sunset: '2027-05-01',
      );
      expect(deprecation.isSunset(DateTime.utc(2027, 4, 30)), isFalse);
      expect(deprecation.isSunset(DateTime.utc(2027, 5, 1)), isTrue);
    });

    test('error enums carry the catalog metadata', () {
      expect(PlatformErrorCode.shardingTenantMigrating.httpStatus, 503);
      expect(PlatformErrorCode.shardingTenantMigrating.retryable, isTrue);
      expect(
        IdentityErrorCode.fromCode('IDENTITY.MFA.CODE_EXPIRED')?.messageKey,
        'error_identity_mfa_code_expired',
      );
      expect(PlatformErrorCode.tryParse('PLATFORM.SAGA.LEASE_LOST'), isNull);
    });

    test('constants come from the contract', () {
      expect(Pagination.maxLimit, 100);
      expect(MfaRules.deviceCodeLength, 8);
      expect(RegExp(IdentifierFormat.pattern).hasMatch(_sessionId), isTrue);
    });
  });
}
