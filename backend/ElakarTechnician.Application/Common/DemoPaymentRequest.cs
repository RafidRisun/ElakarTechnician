namespace ElakarTechnician.Application.Common;

// Explicit acknowledgement used for demo verification and badge payment.
// It contains no payment credentials and does not contact an SMS/payment provider.
public sealed record DemoPaymentRequest(bool ConfirmSimulation);
