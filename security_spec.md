# Chamak Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **UserProfile PII Isolation**: A user document at `/users/{userId}` can only be read or written by the authenticated, email-verified user whose `uid == userId`, or by a verified administrator (`zenzeta2099@gmail.com` with `email_verified == true` or a record in `/admins/{uid}`).
2. **Garage Ownership**: Every `/vehicles/{vehicleId}` document must have `ownerId == request.auth.uid`, an uppercase Indian RTO registration plate, bounded strings, and immutable `ownerId`/`createdAt`.
3. **Booking Relational Integrity**: Every `/bookings/{bookingId}` document created by a customer must reference an existing `/vehicles/{vehicleId}` document owned by that same `request.auth.uid`, start with `status == 'scheduled'`, `washerName == ''`, `rating == 0`, `reviewText == ''`, and use `request.time` for both `createdAt` and `updatedAt`.
4. **Booking Lifecycle & Terminal Locks**:
   - Customers may reschedule (`slotDate`, `slotTime`, `address`, `area`, `pincode`, `notes`) or cancel (`status: 'cancelled'`) only while existing `status == 'scheduled'`.
   - Once `status == 'cancelled'`, no non-admin updates are allowed.
   - Once `status == 'completed'`, customers may submit `rating` (1–5) and `reviewText` once (when `existing().rating == 0`).
   - Verified admins may assign `washerName` and advance `status` across the lifecycle.
5. **Anti-Shadow & Strict Pricing Boundaries**: Every write passes `isValid[Entity]()` validating exact required/allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly` on update), strict types, numeric bounds, Indian PIN code regex, and server timestamps.
6. **Admin Collection Protection**: `/admins/{adminId}` denies all client writes (`allow write: if false`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Vehicle Create**: User `alice` creates `/vehicles/v1` with `ownerId: "bob"`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile Create**: User `alice` creates `/users/alice` adding `isAdmin: true`. -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Token has `email: "zenzeta2099@gmail.com"` with `email_verified: false` reading another user's `/bookings`. -> `PERMISSION_DENIED`.
4. **Blanket List Query Scraping**: User `alice` lists `/bookings` without `where('userId', '==', alice.uid)`. -> `PERMISSION_DENIED`.
5. **Cross-User PII Read**: User `alice` calls `get` on `/users/bob`. -> `PERMISSION_DENIED`.
6. **Orphan / Cross-User Vehicle Booking**: User `alice` creates a booking pointing to `vehicleId: "bob_suv"`. -> `PERMISSION_DENIED`.
7. **Status Shortcut on Create**: User `alice` creates a booking with `status: "completed"` and `rating: 5`. -> `PERMISSION_DENIED`.
8. **Post-Cancellation Resurrection**: User `alice` updates a booking whose `status` is `"cancelled"` back to `"scheduled"`. -> `PERMISSION_DENIED`.
9. **Price Tampering / Negative Total**: User `alice` creates a booking with `totalAmount: -100` or modifies `totalAmount` on reschedule. -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User `alice` creates a vehicle with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`. -> `PERMISSION_DENIED`.
11. **ID Poisoning Attack**: User `alice` creates `/vehicles/{200-char-junk-id}` or injects spaces/symbols into `vehicleId`. -> `PERMISSION_DENIED`.
12. **Array Overflow & Value Poisoning**: User `alice` creates a booking with `addOns` containing 20 elements or a non-string first element `[123]`. -> `PERMISSION_DENIED`.
