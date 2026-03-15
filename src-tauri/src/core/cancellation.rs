use lazy_static::lazy_static;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

lazy_static! {
    /// Global registry of active cancellable operations.
    /// Key: operation_id (String), Value: cancellation flag (Arc<AtomicBool>)
    static ref ACTIVE_OPERATIONS: Mutex<HashMap<String, Arc<AtomicBool>>> = Mutex::new(HashMap::new());
}

/// Create a new cancellation token for an operation and register it globally.
/// Returns the `Arc<AtomicBool>` flag that should be checked periodically in hot loops.
pub fn register_operation(operation_id: &str) -> Arc<AtomicBool> {
    let flag = Arc::new(AtomicBool::new(false));
    let mut ops = ACTIVE_OPERATIONS.lock().unwrap_or_else(|p| p.into_inner());
    ops.insert(operation_id.to_string(), flag.clone());
    flag
}

/// Cancel a previously registered operation by its ID.
/// Returns `true` if the operation was found and cancelled, `false` otherwise.
pub fn cancel_operation(operation_id: &str) -> bool {
    let ops = ACTIVE_OPERATIONS.lock().unwrap_or_else(|p| p.into_inner());
    if let Some(flag) = ops.get(operation_id) {
        flag.store(true, Ordering::Relaxed);
        true
    } else {
        false
    }
}

/// Cancel all previously registered operations whose ID matches a predicate.
pub fn cancel_matching_operations<F>(filter: F)
where
    F: Fn(&str) -> bool,
{
    let ops = ACTIVE_OPERATIONS.lock().unwrap_or_else(|p| p.into_inner());
    for (id, flag) in ops.iter() {
        if filter(id) {
            flag.store(true, Ordering::Relaxed);
        }
    }
}

/// Remove a completed or cancelled operation from the registry.
pub fn unregister_operation(operation_id: &str) {
    let mut ops = ACTIVE_OPERATIONS.lock().unwrap_or_else(|p| p.into_inner());
    ops.remove(operation_id);
}

/// Check if a cancellation flag has been set.
/// Use this inside hot loops: `if is_cancelled(&flag) { return Err(...); }`
#[inline]
pub fn is_cancelled(flag: &AtomicBool) -> bool {
    flag.load(Ordering::Relaxed)
}
